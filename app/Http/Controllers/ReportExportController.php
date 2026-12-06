<?php

namespace App\Http\Controllers;

use App\Modules\Audit\Models\AuditLog;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Intelligence\Services\BiDashboardService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportExportController extends Controller
{
    public function invoices(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user->can('billing.invoice.view') || $user->can('billing.invoice.view-own'), 403);

        $query = Invoice::query()->with(['branch:id,name', 'reservation:id,booking_code'])->latest('id');
        if ($user->can('billing.invoice.view')) {
            $query->visibleTo($user);
        } else {
            $query->where('created_by', $user->id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        $rows = $query->limit(1000)->get();

        return $this->streamCsv('movara-tagihan-'.now()->format('Ymd-His').'.csv', [
            'Nomor Tagihan',
            'Kode Pesanan',
            'Cabang',
            'Status',
            'Subtotal',
            'Diskon',
            'Biaya Tambahan',
            'Total Tagihan',
            'Mata Uang',
            'Diterbitkan',
            'Jatuh Tempo',
            'Lunas Pada',
        ], $rows->map(fn (Invoice $inv) => [
            $inv->invoice_number,
            $inv->reservation?->booking_code ?? '-',
            $inv->branch?->name ?? '-',
            $inv->status->value,
            $inv->subtotal,
            $inv->discount_total,
            $inv->additional_charges,
            $inv->total_amount,
            $inv->currency,
            $inv->issued_at?->format('Y-m-d H:i') ?? '-',
            $inv->due_at?->format('Y-m-d H:i') ?? '-',
            $inv->paid_at?->format('Y-m-d H:i') ?? '-',
        ])->all());
    }

    public function bi(Request $request, BiDashboardService $biService): StreamedResponse
    {
        $user = $request->user();
        $start = $request->filled('start') ? Carbon::parse($request->string('start')->toString())->startOfDay() : now()->startOfMonth();
        $end = $request->filled('end') ? Carbon::parse($request->string('end')->toString())->endOfDay() : now()->endOfDay();
        $branchId = $request->filled('branch_id') ? (int) $request->input('branch_id') : null;

        $data = $biService->build($user, $start, $end, $branchId);

        $rows = [
            ['Periode', "{$data['period']['start']} s/d {$data['period']['end']}"],
            ['Total Pemesanan', $data['reservations']['total']],
            ['Pemesanan Terkonfirmasi', $data['reservations']['confirmed']],
            ['Pemesanan Dibatalkan', $data['reservations']['cancelled']],
            ['Tingkat Selesai (%)', $data['reservations']['completion_rate_pct']],
            ['Total Pendapatan (IDR)', $data['revenue']['total'] ?? 0],
            ['Pertumbuhan Pendapatan (%)', $data['revenue']['growth_pct'] ?? '-'],
            ['Total Unit Armada', $data['fleet']['total'] ?? 0],
            ['Pemakaian Armada (%)', $data['fleet']['utilization_rate_pct'] ?? 0],
            ['Retensi Pelanggan (%)', $data['customer']['retention_rate_pct'] ?? 0],
            ['Jumlah Tugas Servis', $data['maintenance']['count'] ?? 0],
            ['Total Biaya Perawatan (IDR)', $data['maintenance']['total_cost'] ?? 0],
        ];

        foreach ($data['revenue']['by_branch'] ?? [] as $branchRow) {
            $rows[] = ["Pendapatan — {$branchRow['branch_name']} (IDR)", $branchRow['amount']];
        }

        return $this->streamCsv('movara-laporan-bisnis-'.now()->format('Ymd-His').'.csv', ['Metrik', 'Nilai'], $rows);
    }

    public function audit(Request $request): StreamedResponse
    {
        abort_unless($request->user()->can('audit.view'), 403);

        $query = AuditLog::query()->with('user:id,name')->latest('id');
        if ($request->filled('module')) {
            $query->where('module', $request->string('module')->toString());
        }
        if ($request->filled('action')) {
            $query->where('action', 'like', '%'.$request->string('action')->toString().'%');
        }

        $rows = $query->limit(1000)->get();

        return $this->streamCsv('movara-catatan-aktivitas-'.now()->format('Ymd-His').'.csv', [
            'ID',
            'Waktu',
            'Bagian',
            'Aktivitas',
            'Pengguna',
            'ID Data',
            'Alamat IP',
        ], $rows->map(fn (AuditLog $log) => [
            $log->id,
            $log->created_at?->format('Y-m-d H:i:s') ?? '-',
            $log->module ?? '-',
            $log->action,
            $log->user?->name ?? 'Sistem',
            $log->record_id ?? '-',
            $log->ip_address ?? '-',
        ])->all());
    }

    /**
     * @param  list<string>  $headers
     * @param  list<list<mixed>>  $rows
     */
    private function streamCsv(string $filename, array $headers, array $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($headers, $rows) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM agar Excel membaca karakter Indonesia dengan benar
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers);
            foreach ($rows as $row) {
                fputcsv($out, $row);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
