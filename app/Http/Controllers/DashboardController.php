<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\Refund;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Intelligence\Services\BiDashboardService;
use App\Modules\Maintenance\Models\MaintenancePrediction;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Models\ReservationChange;
use App\Modules\Risk\Models\RiskAssessment;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class DashboardController extends Controller
{
    public function __invoke(Request $request, BiDashboardService $biService): Response
    {
        $user = $request->user();
        $roles = $user->getRoleNames()->values()->all();
        $roleView = $this->resolveRoleView($roles);

        $roleData = match ($roleView) {
            'customer' => $this->customerData($user),
            'admin_rental' => $this->adminRentalData($user),
            'finance' => $this->financeData($user),
            'teknisi' => $this->teknisiData($user),
            'executive' => $this->executiveData($user, $biService, in_array(RoleName::Owner->value, $roles, true)),
            'sysadmin' => $this->sysAdminData(),
            default => [],
        };

        return Inertia::render('dashboard', [
            'roleView' => $roleView,
            'roleData' => $roleData,
        ]);
    }

    /** @param list<string> $roles */
    private function resolveRoleView(array $roles): string
    {
        if (in_array(RoleName::SystemAdministrator->value, $roles, true)) {
            return 'sysadmin';
        }
        if (in_array(RoleName::Owner->value, $roles, true) || in_array(RoleName::ManagerCabang->value, $roles, true)) {
            return 'executive';
        }
        if (in_array(RoleName::FinanceStaff->value, $roles, true)) {
            return 'finance';
        }
        if (in_array(RoleName::AdminRental->value, $roles, true)) {
            return 'admin_rental';
        }
        if (in_array(RoleName::Teknisi->value, $roles, true)) {
            return 'teknisi';
        }
        if (in_array(RoleName::Customer->value, $roles, true)) {
            return 'customer';
        }

        return 'default';
    }

    private function customerData(User $user): array
    {
        $customer = Customer::query()
            ->with(['activeMembership.level'])
            ->where('user_id', $user->id)
            ->first();

        $availableVehicles = Vehicle::query()
            ->with(['category:id,name,base_daily_rate', 'branch:id,code,name'])
            ->where('status', VehicleStatus::Available)
            ->orderBy('vehicle_code')
            ->limit(6)
            ->get()
            ->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'vehicle_code' => $v->vehicle_code,
                'brand' => $v->brand,
                'model' => $v->model,
                'year' => $v->year,
                'transmission' => $v->transmission ?? 'automatic',
                'seat_capacity' => $v->seat_capacity ?? 5,
                'category_name' => $v->category?->name ?? $v->type,
                'branch_id' => $v->branch_id,
                'branch_name' => $v->branch?->name ?? '-',
                'daily_rate' => $v->effectiveDailyRate(),
            ])
            ->all();

        $recentReservations = $customer
            ? Reservation::query()
                ->with(['branch:id,name', 'vehicle:id,brand,model,plate_number'])
                ->where(function ($q) use ($customer, $user) {
                    $q->where('customer_id', $customer->id)->orWhere('created_by', $user->id);
                })
                ->latest('id')
                ->limit(5)
                ->get()
                ->map(fn (Reservation $r) => [
                    'id' => $r->id,
                    'booking_code' => $r->booking_code,
                    'vehicle_label' => $r->vehicle ? "{$r->vehicle->brand} {$r->vehicle->model}" : "Unit #{$r->vehicle_id}",
                    'branch_name' => $r->branch?->name ?? '-',
                    'start_at' => $r->start_at?->format('d M Y H:i'),
                    'end_at' => $r->end_at?->format('d M Y H:i'),
                    'status' => $r->status->value,
                    'quoted_total' => $r->quoted_total,
                    'currency' => $r->currency,
                ])
                ->all()
            : [];

        $unpaidInvoices = $customer
            ? Invoice::query()
                ->where('customer_id', $customer->id)
                ->where('status', InvoiceStatus::Unpaid)
                ->latest('id')
                ->limit(5)
                ->get()
                ->map(fn (Invoice $inv) => [
                    'id' => $inv->id,
                    'invoice_number' => $inv->invoice_number,
                    'total_amount' => $inv->total_amount,
                    'currency' => $inv->currency,
                    'due_at' => $inv->due_at?->format('d M Y H:i'),
                ])
                ->all()
            : [];

        return [
            'verification_status' => $customer?->verification_status?->value ?? 'unverified',
            'membership_name' => $customer?->activeMembership?->level?->name ?? 'Reguler',
            'membership_discount' => $customer?->activeMembership?->level?->discount_rate ?? '0.00',
            'available_vehicles' => $availableVehicles,
            'recent_reservations' => $recentReservations,
            'unpaid_invoices' => $unpaidInvoices,
        ];
    }

    private function adminRentalData(User $user): array
    {
        $pickupQueueQuery = Reservation::query()
            ->visibleTo($user)
            ->where('status', ReservationStatus::Confirmed)
            ->whereNotIn('id', RentalTransaction::query()->select('reservation_id'));

        $pickupQueue = (clone $pickupQueueQuery)
            ->with(['vehicle:id,vehicle_code,brand,model,plate_number', 'branch:id,name'])
            ->orderBy('start_at')
            ->limit(6)
            ->get()
            ->map(fn (Reservation $r) => [
                'id' => $r->id,
                'booking_code' => $r->booking_code,
                'vehicle_label' => $r->vehicle ? "{$r->vehicle->brand} {$r->vehicle->model} ({$r->vehicle->plate_number})" : "Unit #{$r->vehicle_id}",
                'branch_name' => $r->branch?->name ?? '-',
                'start_at' => $r->start_at?->format('d M Y H:i'),
            ])
            ->all();

        $activeRentalsQuery = RentalTransaction::query()
            ->visibleTo($user)
            ->where('status', RentalStatus::Active);

        $activeRentals = (clone $activeRentalsQuery)
            ->with(['vehicle:id,vehicle_code,brand,model,plate_number', 'branch:id,name'])
            ->latest('picked_up_at')
            ->limit(6)
            ->get()
            ->map(fn (RentalTransaction $rt) => [
                'id' => $rt->id,
                'rental_code' => $rt->rental_code,
                'vehicle_label' => $rt->vehicle ? "{$rt->vehicle->brand} {$rt->vehicle->model} ({$rt->vehicle->plate_number})" : '-',
                'branch_name' => $rt->branch?->name ?? '-',
                'scheduled_end_at' => $rt->scheduled_end_at?->format('d M Y H:i'),
                'is_late' => $rt->isLate(),
            ])
            ->all();

        return [
            'kpis' => [
                'ready_pickup_count' => (clone $pickupQueueQuery)->count(),
                'active_rentals_count' => (clone $activeRentalsQuery)->count(),
                'pending_customers_count' => Customer::query()->where('verification_status', VerificationStatus::Pending)->count(),
                'available_vehicles_count' => Vehicle::query()->visibleTo($user)->where('status', VehicleStatus::Available)->count(),
            ],
            'pickup_queue' => $pickupQueue,
            'active_rentals' => $activeRentals,
            'alerts' => [
                'pending_risk_count' => RiskAssessment::query()->where('status', 'pending_review')->count(),
                'geofence_exited_count' => GeofenceEvent::query()->visibleTo($user)->where('event_type', 'exited')->count(),
            ],
        ];
    }

    private function financeData(User $user): array
    {
        $paidTotal = (float) Invoice::query()->visibleTo($user)->where('status', InvoiceStatus::Paid)->sum('total_amount');
        $unpaidQuery = Invoice::query()->visibleTo($user)->where('status', InvoiceStatus::Unpaid);
        $unpaidTotal = (float) (clone $unpaidQuery)->sum('total_amount');
        $unpaidCount = (clone $unpaidQuery)->count();

        $invoiceIds = Invoice::query()->visibleTo($user)->select('id');
        $pendingPayments = Payment::query()->whereIn('invoice_id', $invoiceIds)->where('status', PaymentStatus::Pending)->count();
        $pendingRefunds = Refund::query()->whereIn('status', ['REQUESTED', 'pending'])->count();

        $unpaidInvoices = (clone $unpaidQuery)
            ->with(['branch:id,name', 'reservation:id,booking_code'])
            ->latest('issued_at')
            ->limit(8)
            ->get()
            ->map(fn (Invoice $inv) => [
                'id' => $inv->id,
                'invoice_number' => $inv->invoice_number,
                'booking_code' => $inv->reservation?->booking_code,
                'branch_name' => $inv->branch?->name ?? '-',
                'total_amount' => $inv->total_amount,
                'currency' => $inv->currency,
                'due_at' => $inv->due_at?->format('d M Y H:i'),
            ])
            ->all();

        return [
            'kpis' => [
                'paid_total' => $paidTotal,
                'unpaid_total' => $unpaidTotal,
                'unpaid_count' => $unpaidCount,
                'pending_payments_count' => $pendingPayments,
                'pending_refunds_count' => $pendingRefunds,
            ],
            'unpaid_invoices' => $unpaidInvoices,
        ];
    }

    private function teknisiData(User $user): array
    {
        $openWoQuery = MaintenanceWorkOrder::query()
            ->visibleTo($user)
            ->whereNotIn('status', ['verified', 'cancelled']);

        $workOrders = (clone $openWoQuery)
            ->latest('opened_at')
            ->limit(8)
            ->get()
            ->map(fn (MaintenanceWorkOrder $wo) => [
                'id' => $wo->id,
                'work_order_number' => $wo->work_order_number,
                'vehicle_id' => $wo->vehicle_id,
                'title' => $wo->title,
                'priority' => is_object($wo->priority) ? $wo->priority->value : (string) $wo->priority,
                'status' => is_object($wo->status) ? $wo->status->value : (string) $wo->status,
                'opened_at' => $wo->opened_at?->format('d M Y H:i'),
            ])
            ->all();

        $predictionsQuery = MaintenancePrediction::query()
            ->visibleTo($user)
            ->where('status', 'pending');

        $predictions = (clone $predictionsQuery)
            ->with('vehicle:id,vehicle_code,brand,model,plate_number')
            ->orderByDesc('risk_score')
            ->limit(5)
            ->get()
            ->map(fn (MaintenancePrediction $p) => [
                'id' => $p->id,
                'vehicle_label' => $p->vehicle ? "{$p->vehicle->vehicle_code} — {$p->vehicle->brand} {$p->vehicle->model}" : "Unit #{$p->vehicle_id}",
                'predicted_risk' => $p->predicted_risk,
                'risk_score' => $p->risk_score,
                'recommended_action' => $p->recommended_action,
                'recommended_due_date' => $p->recommended_due_date?->toDateString(),
            ])
            ->all();

        return [
            'kpis' => [
                'open_wo_count' => (clone $openWoQuery)->count(),
                'due_schedules_count' => MaintenanceSchedule::query()->visibleTo($user)->whereIn('status', ['due', 'scheduled'])->count(),
                'maintenance_vehicles_count' => Vehicle::query()->visibleTo($user)->where('status', VehicleStatus::Maintenance)->count(),
                'high_predictions_count' => (clone $predictionsQuery)->whereIn('predicted_risk', ['HIGH', 'CRITICAL'])->count(),
            ],
            'work_orders' => $workOrders,
            'predictions' => $predictions,
        ];
    }

    private function executiveData(User $user, BiDashboardService $biService, bool $isOwner): array
    {
        $bi = $biService->build($user, now()->startOfMonth(), now()->endOfMonth());

        return [
            'is_owner' => $isOwner,
            'bi' => $bi,
            'pending_risk_count' => RiskAssessment::query()->where('status', 'pending_review')->count(),
            'pending_reschedule_count' => ReservationChange::query()->where('status', 'pending')->count(),
            'high_predictions_count' => MaintenancePrediction::query()
                ->visibleTo($user)
                ->where('status', 'pending')
                ->whereIn('predicted_risk', ['HIGH', 'CRITICAL'])
                ->count(),
        ];
    }

    private function sysAdminData(): array
    {
        $roleDistribution = Role::query()
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn (Role $r) => ['role' => $r->name, 'count' => $r->users_count])
            ->all();

        $recentAudits = AuditLog::query()
            ->with('user:id,name')
            ->latest('id')
            ->limit(8)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'module' => $log->module ?? 'system',
                'action' => $log->action,
                'user_name' => $log->user?->name ?? 'Sistem',
                'created_at' => $log->created_at?->format('d M Y H:i'),
            ])
            ->all();

        return [
            'kpis' => [
                'total_users' => User::query()->count(),
                'total_roles' => count($roleDistribution),
                'active_branches' => Branch::query()->where('is_active', true)->count(),
                'audit_count' => AuditLog::query()->count(),
            ],
            'role_distribution' => $roleDistribution,
            'recent_audits' => $recentAudits,
        ];
    }
}
