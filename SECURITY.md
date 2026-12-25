# security policy

## reporting a vulnerability

report security issues privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. please do not open a public issue for security problems.

include the affected version, steps to reproduce, and what you expected to happen.

## supported versions

only the latest published version of `honor-ctx` receives security fixes.

## scope

honor runs locally and only reads: it walks the folders you point it at, and loads instruction files, to report what each coding tool would load. it makes no network calls. the only thing it writes is the github job summary: with `--format github` it appends to the file `$GITHUB_STEP_SUMMARY` names. relevant reports include reading files outside the project root, following links or imports out of the repository, a crafted instruction file that crashes or hangs the check, or anything that makes honor run code from the files it reads.
