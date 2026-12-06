<?php

namespace App\Modules\Reservation\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Services\CreateInvoiceForReservation;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Models\Customer;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Models\ReservationChange;
use App\Modules\Reservation\Services\CancelReservation;
use App\Modules\Reservation\Services\CreateReservation;
use App\Modules\Reservation\Services\RescheduleReservation;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless(
            $user->can('reservation.view') || $user->can('reservation.view-own') || $user->can('reservation.create'),
            403
        );

        $query = Reservation::query()
            ->with([
                'changes' => fn ($q) => $q->latest(),
                'vehicle:id,brand,model,year,plate_number,vehicle_category_id',
                'vehicle.category:id,code,name',
            ])
            ->latest();

        if ($user->can('reservation.view')) {
            $query->visibleTo($user);
        } else {
            $customerId = $user->customer?->id;
            $query->where(function ($q) use ($user, $customerId) {
                $q->where('created_by', $user->id);
                if ($customerId !== null) {
                    $q->orWhere('customer_id', $customerId);
                }
            });
        }

        $branches = Branch::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name'])
            ->keyBy('id');

        $rows = $query->limit(50)->get();
        $activeInvoices = Invoice::query()
            ->whereIn('reservation_id', $rows->pluck('id'))
            ->whereIn('status', [InvoiceStatus::Unpaid->value, InvoiceStatus::Paid->value])
            ->latest('id')
            ->get()
            ->unique('reservation_id')
            ->keyBy('reservation_id');

        $rentalsByReservation = RentalTransaction::query()
            ->whereIn('reservation_id', $rows->pluck('id'))
            ->get(['id', 'reservation_id', 'rental_code', 'status'])
            ->keyBy('reservation_id');

        $reservations = $rows->map(function (Reservation $r) use ($user, $branches, $activeInvoices, $rentalsByReservation) {
            $invoice = $activeInvoices->get($r->id);
            $rental = $rentalsByReservation->get($r->id);
            $canPayOwn = $user->can('billing.payment.create-own') && $r->created_by === $user->id;
            $canCreateStaff = $user->can('billing.invoice.create') && $user->canAccessBranch($r->branch_id);

            return [
                'id' => $r->id,
                'booking_code' => $r->booking_code,
                'customer_id' => $r->customer_id,
                'vehicle_id' => $r->vehicle_id,
                'vehicle_label' => $r->vehicle ? "{$r->vehicle->brand} {$r->vehicle->model}" : "Unit #{$r->vehicle_id}",
                'vehicle_year' => $r->vehicle?->year,
                'vehicle_plate' => $r->vehicle?->plate_number,
                'vehicle_category_code' => $r->vehicle?->category?->code ?? 'MPV',
                'vehicle_category_name' => $r->vehicle?->category?->name ?? 'Armada',
                'branch_name' => $branches->get($r->branch_id)?->name ?? "Cabang #{$r->branch_id}",
                'return_branch_name' => $r->return_branch_id
                    ? ($branches->get($r->return_branch_id)?->name ?? "Cabang #{$r->return_branch_id}")
                    : null,
                'start_at' => $r->start_at?->format('Y-m-d H:i'),
                'end_at' => $r->end_at?->format('Y-m-d H:i'),
                'status' => $r->status->value,
                'quoted_total' => $r->quoted_total,
                'currency' => $r->currency,
                'hold_expires_at' => $r->hold_expires_at?->format('Y-m-d H:i'),
                'can_cancel' => $user->can('cancel', $r) && in_array($r->status->value, config('reservation.cancellable_statuses'), true),
                'can_approve' => $user->can('approve', $r),
                'invoice_id' => $invoice?->id,
                'invoice_status' => $invoice?->status?->value,
                'can_view_invoice' => $invoice !== null && $user->can('view', $invoice),
                'can_create_invoice' => $invoice === null
                    && ! in_array($r->status->value, ['cancelled', 'expired'], true)
                    && (($canPayOwn && $r->quoted_total !== null) || $canCreateStaff),
                'rental_id' => $rental?->id,
                'rental_code' => $rental?->rental_code,
                'can_pickup' => $rental === null
                    && $r->status === ReservationStatus::Confirmed
                    && $user->can('pickup', [RentalTransaction::class, $r]),
                'changes' => $r->changes->map(fn (ReservationChange $c) => [
                    'id' => $c->id,
                    'new_start_at' => $c->new_start_at?->format('Y-m-d H:i'),
                    'new_end_at' => $c->new_end_at?->format('Y-m-d H:i'),
                    'status' => $c->status,
                    'reason' => $c->reason,
                ])->all(),
            ];
        });

        return Inertia::render('reservations/index', [
            'reservations' => $reservations,
            'canCreate' => $user->can('create', Reservation::class),
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Reservation::class);

        $user = $request->user();
        $branchQuery = Branch::query()->where('is_active', true)->orderBy('name');
        if ($user->can('reservation.view')) {
            $ids = $user->accessibleBranchIds();
            if ($ids !== null) {
                $branchQuery->whereIn('id', $ids);
            }
        }

        $vehicleQuery = Vehicle::query()->operational()->with('category:id,name,base_daily_rate')->orderBy('brand');
        if ($user->can('reservation.view')) {
            $vehicleQuery->visibleTo($user);
        }

        $customers = $user->can('reservation.view')
            ? Customer::query()->with('user:id,name,email')->orderBy('id')->limit(100)->get()
                ->map(fn (Customer $c) => [
                    'id' => $c->id,
                    'label' => ($c->user?->name ?? "Customer #{$c->id}")." ({$c->verification_status->value})",
                ])->all()
            : Customer::query()->where('user_id', $user->id)->get()
                ->map(fn (Customer $c) => [
                    'id' => $c->id,
                    'label' => "{$user->name} ({$c->verification_status->value})",
                ])->all();

        return Inertia::render('reservations/create', [
            'branches' => $branchQuery->get(['id', 'code', 'name']),
            'vehicles' => $vehicleQuery->get()->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'branch_id' => $v->branch_id,
                'label' => "{$v->brand} {$v->model} ({$v->plate_number}) — IDR ".number_format((float) ($v->effectiveDailyRate() ?? 0), 0, ',', '.').'/hari',
            ])->all(),
            'customers' => $customers,
            'preselected' => [
                'vehicle_id' => $request->query('vehicle_id') ? (string) $request->query('vehicle_id') : null,
                'branch_id' => $request->query('branch_id') ? (string) $request->query('branch_id') : null,
            ],
        ]);
    }

    public function store(
        Request $request,
        CreateReservation $creator,
        CreateInvoiceForReservation $invoiceCreator,
    ): RedirectResponse {
        Gate::authorize('create', Reservation::class);

        $data = $request->validate([
            'customer_id' => ['required', 'integer', 'min:1'],
            'vehicle_id' => ['required', 'integer', 'min:1'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'return_branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'promo_code' => ['nullable', 'string', 'max:40'],
        ]);

        $user = $request->user();
        if ($user->can('reservation.view') && ! $user->canAccessBranch((int) $data['branch_id'])) {
            abort(403, 'Anda tidak memiliki akses ke cabang pickup tersebut.');
        }

        try {
            $reservation = $creator->handle(
                customerId: (int) $data['customer_id'],
                vehicleId: (int) $data['vehicle_id'],
                pickupBranchId: (int) $data['branch_id'],
                returnBranchId: isset($data['return_branch_id']) ? (int) $data['return_branch_id'] : null,
                start: Carbon::parse($data['start_at']),
                end: Carbon::parse($data['end_at']),
                actorId: $user->id,
                promoCode: $data['promo_code'] ?? null,
            );
        } catch (ReservationException $e) {
            return back()->withErrors(['booking' => $e->getMessage()])->withInput();
        }

        if ($request->boolean('redirect_to_invoice')) {
            try {
                $invoice = $invoiceCreator->handle($reservation->id, $user->id);

                return redirect()
                    ->route('billing.invoices.show', $invoice)
                    ->with('success', "Pesanan {$reservation->booking_code} berhasil dibuat. Silakan selesaikan pembayaran tagihan Anda.");
            } catch (BillingException) {
                // Fallback ke daftar reservasi jika tagihan belum bisa diterbitkan.
            }
        }

        return redirect()
            ->route('reservations.index')
            ->with('success', "Booking {$reservation->booking_code} berhasil dibuat.");
    }

    public function cancel(Request $request, Reservation $reservation, CancelReservation $canceller): RedirectResponse
    {
        Gate::authorize('cancel', $reservation);

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        try {
            $canceller->handle($reservation, $data['reason'] ?? 'Dibatalkan melalui UI', $request->user()->id);
        } catch (ReservationException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Booking {$reservation->booking_code} berhasil dibatalkan.");
    }

    public function requestReschedule(Request $request, Reservation $reservation, RescheduleReservation $rescheduler): RedirectResponse
    {
        Gate::authorize('view', $reservation);

        $data = $request->validate([
            'new_start_at' => ['required', 'date'],
            'new_end_at' => ['required', 'date', 'after:new_start_at'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        try {
            $rescheduler->request(
                $reservation,
                Carbon::parse($data['new_start_at']),
                Carbon::parse($data['new_end_at']),
                $data['reason'] ?? null,
                $request->user()->id,
            );
        } catch (ReservationException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Permintaan ubah jadwal untuk {$reservation->booking_code} telah dikirim.");
    }

    public function decideReschedule(Request $request, ReservationChange $change, RescheduleReservation $rescheduler): RedirectResponse
    {
        $reservation = Reservation::findOrFail($change->reservation_id);
        Gate::authorize('approve', $reservation);

        $data = $request->validate([
            'approve' => ['required', 'boolean'],
        ]);

        try {
            $rescheduler->decide($change, (bool) $data['approve'], $request->user()->id);
        } catch (ReservationException $e) {
            return back()->with('error', $e->getMessage());
        }

        $label = $data['approve'] ? 'disetujui' : 'ditolak';

        return back()->with('success', "Perubahan jadwal {$reservation->booking_code} {$label}.");
    }
}
