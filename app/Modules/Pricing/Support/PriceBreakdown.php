<?php

namespace App\Modules\Pricing\Support;

final class PriceBreakdown
{
    /**
     * @param  list<array{code:string,base_amount:string,multiplier:string,quantity:string,amount:string,metadata:array}>  $components
     */
    public function __construct(
        public readonly array $components,
        public readonly string $subtotal,
        public readonly string $total,
        public readonly string $currency = 'IDR',
    ) {}
}
