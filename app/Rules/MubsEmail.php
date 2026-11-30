<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Only MUBS email addresses may be used. Students must use their student
 * number address (e.g. 2400725284@mubs.ac.ug); lecturers and staff may use
 * any @mubs.ac.ug address.
 */
class MubsEmail implements ValidationRule
{
    public const DOMAIN = 'mubs.ac.ug';

    public function __construct(protected ?string $type = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $email = mb_strtolower(trim((string) $value));

        if (! str_ends_with($email, '@'.self::DOMAIN)) {
            $fail('Use your MUBS email address ending in @'.self::DOMAIN.', for example 2400725284@'.self::DOMAIN.'.');

            return;
        }

        if ($this->type === 'student' && ! self::isStudentEmail($email)) {
            $fail('Students must use their student number email, for example 2400725284@'.self::DOMAIN.'.');
        }
    }

    public static function isStudentEmail(string $email): bool
    {
        return (bool) preg_match('/^\d{10}@'.preg_quote(self::DOMAIN, '/').'$/', mb_strtolower(trim($email)));
    }

    /** The student number taken from a student email, e.g. 2400725284. */
    public static function studentNumber(string $email): string
    {
        return strstr(mb_strtolower(trim($email)), '@', true);
    }
}
