# Fadetouched for Limine

1. Back up `limine.conf`.
2. Find the global section before the first boot entry.
3. Merge the four `term_` settings from [`fadetouched.conf`](fadetouched.conf) into that section.

Update existing keys in place. Leave boot entries and paths intact.

If a tool generates `limine.conf`, edit its source config to keep the colors after updates.
