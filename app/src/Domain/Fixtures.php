<?php
declare(strict_types=1);

namespace Lorcove\Domain;

use Lorcove\Core\Clock;
use Lorcove\Core\Config;
use Lorcove\Core\DB;

/**
 * LOCAL TEST FIXTURES ONLY. Never runs when APP_ENV=production.
 * Passwords are documented in docs/SETUP.md for local acceptance testing.
 */
final class Fixtures
{
    public const PASSWORD = 'lorcove-local-1';

    public static function run(): array
    {
        if (Config::isProduction()) return [];
        $log = [];
        $accounts = [
            ['free@lorcove.test', 'Free Fixture', null],
            ['premium@lorcove.test', 'Premium Fixture', 'premium'],
            ['studio@lorcove.test', 'Studio Fixture', 'studio'],
        ];
        foreach ($accounts as [$email, $name, $tier]) {
            $u = Users::byEmail($email) ?? Users::create($email, self::PASSWORD, $name, null, true);
            if ($tier && !DB::value('SELECT id FROM entitlement_grants WHERE op_ref = :o', ['o' => 'fixture:' . $email])) {
                $start = Clock::now();
                Access::grant((int) $u['id'], $tier, 'staff', 'fixture', 'Local test fixture', $start, $start->modify('+365 days'), 'fixture:' . $email);
            }
            $log[] = "fixture $email";
        }
        if (!DB::value("SELECT id FROM staff_members WHERE external_ref = 'local:owner'")) {
            DB::insert('staff_members', ['external_ref' => 'local:owner', 'display_name' => 'Local owner (dev shell)', 'role' => 'owner', 'status' => 'active',
                'created_at' => Clock::sql(), 'updated_at' => Clock::sql()]);
        }
        return $log;
    }
}
