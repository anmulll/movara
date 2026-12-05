<?php

namespace Tests\Feature;

use Tests\TestCase;

class DeploymentHealthTest extends TestCase
{
    public function test_healthcheck_endpoint_returns_ok(): void
    {
        $this->get('/up')->assertOk();
    }

    public function test_trusted_proxy_headers_resolve_https_scheme(): void
    {
        $this->withHeaders([
            'X-Forwarded-Proto' => 'https',
            'X-Forwarded-For' => '203.0.113.10',
        ])->get('/up')->assertOk();

        $this->assertTrue(request()->isSecure());
        $this->assertSame('203.0.113.10', request()->ip());
    }
}
