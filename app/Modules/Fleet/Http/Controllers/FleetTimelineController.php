<?php

namespace App\Modules\Fleet\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FleetTimelineController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user->can('fleet.view') || $user->can('rental.view') || $user->can('reservation.view'), 403);

        $startDate = $request->filled('start')
            ? Carbon::parse($request->string('start')->toString())->startOfDay()
            : now()->startOfDay();
        $days = 14;
        $endDate = $startDate->copy()->addDays($days - 1)->endOfDay();

        $dates = [];
        for ($i = 0; $i < $days; $i++) {
            $d = $startDate->copy()->addDays($i);
            $dates[] = [
                'ymd' => $d->toDateString(),
                'day' => $d->format('d'),
                'weekday' => $d->locale('id')->isoFormat('ddd'),
                'is_today' => $d->isToday(),
            ];
        }

        $vehicles = Vehicle::query()
            ->visibleTo($user)
            ->with(['branch:id,code,name', 'category:id,name'])
            ->orderBy('branch_id')
            ->orderBy('brand')
            ->get();

        $vehicleIds = $vehicles->pluck('id');

        $reservations = Reservation::query()
            ->whereIn('vehicle_id', $vehicleIds)
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Booked, ReservationStatus::PendingPayment])
            ->where('end_at', '>=', $startDate)
            ->where('start_at', '<=', $endDate)
            ->get()
            ->groupBy('vehicle_id');

        $workOrders = MaintenanceWorkOrder::query()
            ->whereIn('vehicle_id', $vehicleIds)
            ->whereIn('status', ['open', 'in_progress', 'completed'])
            ->get()
            ->groupBy('vehicle_id');

        $rows = $vehicles->map(function (Vehicle $v) use ($reservations, $workOrders, $dates) {
            $vRes = $reservations->get($v->id, collect());
            $vWo = $workOrders->get($v->id, collect());

            $cells = [];
            foreach ($dates as $dt) {
                $ymd = $dt['ymd'];
                $matchedWo = $vWo->first(function (MaintenanceWorkOrder $wo) use ($ymd) {
                    $openYmd = $wo->opened_at?->toDateString() ?? now()->toDateString();
                    $endYmd = $wo->completed_at?->toDateString() ?? now()->addDays(2)->toDateString();

                    return $ymd >= $openYmd && $ymd <= $endYmd;
                });

                if ($matchedWo) {
                    $cells[$ymd] = [
                        'type' => 'maintenance',
                        'label' => $matchedWo->work_order_number,
                        'detail' => "Servis: {$matchedWo->title}",
                    ];
                    continue;
                }

                $matchedRes = $vRes->first(fn (Reservation $r) => $ymd >= $r->start_at->toDateString() && $ymd <= $r->end_at->toDateString());
                if ($matchedRes) {
                    $cells[$ymd] = [
                        'type' => $matchedRes->status === ReservationStatus::Confirmed ? 'confirmed' : 'pending',
                        'label' => $matchedRes->booking_code,
                        'detail' => "Pesanan {$matchedRes->booking_code} ({$matchedRes->start_at->format('d/m')} - {$matchedRes->end_at->format('d/m')})",
                    ];
                    continue;
                }

                $cells[$ymd] = ['type' => 'free', 'label' => '', 'detail' => 'Tersedia'];
            }

            return [
                'id' => $v->id,
                'label' => "{$v->brand} {$v->model}",
                'plate_number' => $v->plate_number,
                'branch_name' => $v->branch?->name ?? '-',
                'status' => $v->status->value,
                'cells' => $cells,
            ];
        })->all();

        return Inertia::render('fleet/timeline', [
            'startDate' => $startDate->toDateString(),
            'prevStart' => $startDate->copy()->subDays(14)->toDateString(),
            'nextStart' => $startDate->copy()->addDays(14)->toDateString(),
            'dates' => $dates,
            'rows' => $rows,
        ]);
    }
}
