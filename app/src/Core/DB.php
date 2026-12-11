<?php
declare(strict_types=1);

namespace Lorcove\Core;

use PDO;
use PDOStatement;
use Throwable;

/** Thin PDO wrapper. Every query uses bound parameters. */
final class DB
{
    private static ?PDO $pdo = null;
    private static int $depth = 0;

    public static function pdo(): PDO
    {
        if (self::$pdo) return self::$pdo;
        $c = Config::get('db');
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
            PDO::ATTR_TIMEOUT => 5,
        ];
        // DB_HOST may list fallbacks ("localhost,srv1987.hstgr.io"): the first server that lets us in is used.
        $hosts = self::hosts();
        foreach ($hosts as $i => $host) {
            try {
                self::$pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $c['port'], $c['name']), $c['user'], $c['pass'], $opts);
                break;
            } catch (\PDOException $e) {
                $code = (int) ($e->errorInfo[1] ?? $e->getCode());
                if ($i === count($hosts) - 1 || !in_array($code, [1045, 1130, 2002, 2003, 2005, 2006], true)) throw $e;
            }
        }
        self::$pdo->exec("SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
        return self::$pdo;
    }

    /** @return string[] database servers to try, in order */
    public static function hosts(): array
    {
        return array_values(array_filter(array_map('trim', explode(',', Config::str('db.host', '127.0.0.1'))))) ?: ['127.0.0.1'];
    }

    public static function use(PDO $pdo): void { self::$pdo = $pdo; }
    public static function reset(): void { self::$pdo = null; self::$depth = 0; }

    public static function run(string $sql, array $params = []): PDOStatement
    {
        $stmt = self::pdo()->prepare($sql);
        foreach ($params as $k => $v) {
            $name = is_int($k) ? $k + 1 : (str_starts_with((string) $k, ':') ? $k : ':' . $k);
            $type = is_int($v) ? PDO::PARAM_INT : (is_bool($v) ? PDO::PARAM_BOOL : ($v === null ? PDO::PARAM_NULL : PDO::PARAM_STR));
            $stmt->bindValue($name, is_bool($v) ? (int) $v : $v, $type === PDO::PARAM_BOOL ? PDO::PARAM_INT : $type);
        }
        $stmt->execute();
        return $stmt;
    }

    public static function one(string $sql, array $params = []): ?array
    {
        $row = self::run($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    public static function all(string $sql, array $params = []): array { return self::run($sql, $params)->fetchAll(); }

    public static function value(string $sql, array $params = []): mixed
    {
        $v = self::run($sql, $params)->fetchColumn();
        return $v === false ? null : $v;
    }

    public static function exec(string $sql, array $params = []): int { return self::run($sql, $params)->rowCount(); }

    public static function insert(string $table, array $data): int
    {
        $cols = array_keys($data);
        $sql = sprintf('INSERT INTO `%s` (%s) VALUES (%s)', $table,
            implode(',', array_map(fn($c) => "`$c`", $cols)),
            implode(',', array_map(fn($c) => ":$c", $cols)));
        self::run($sql, $data);
        return (int) self::pdo()->lastInsertId();
    }

    /** @param array $where column => value (AND-ed equality) */
    public static function update(string $table, array $data, array $where): int
    {
        $set = implode(',', array_map(fn($c) => "`$c` = :s_$c", array_keys($data)));
        $cond = implode(' AND ', array_map(fn($c) => "`$c` = :w_$c", array_keys($where)));
        $params = [];
        foreach ($data as $k => $v) $params["s_$k"] = $v;
        foreach ($where as $k => $v) $params["w_$k"] = $v;
        return self::exec("UPDATE `$table` SET $set WHERE $cond", $params);
    }

    /** Runs $fn in a transaction; nested calls join the outer transaction. */
    public static function tx(callable $fn): mixed
    {
        $pdo = self::pdo();
        if (self::$depth > 0) { self::$depth++; try { return $fn(); } finally { self::$depth--; } }
        self::$depth = 1;
        $pdo->beginTransaction();
        try {
            $result = $fn();
            $pdo->commit();
            return $result;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        } finally {
            self::$depth = 0;
        }
    }

    public static function isDuplicate(Throwable $e): bool
    {
        return $e instanceof \PDOException && ($e->errorInfo[1] ?? null) === 1062;
    }
}
