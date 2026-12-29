# Source this before using Blood here: . ./env.sh
# It looks for Blood in ~/.blood and for clang on the PATH. If yours are elsewhere, set BLOOD_HOME, BLOOD_CC (clang)
# and LLD_DIR (the folder with lld-link) yourself, or write them into env.local.sh, which git leaves alone.
# A worktree without that file uses the one in the main checkout.
etch_here="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
etch_main="$(dirname "$(git -C "$etch_here" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)")"
for etch_file in "$etch_here/env.local.sh" "$etch_main/env.local.sh"; do
  if [ -f "$etch_file" ]; then . "$etch_file"; break; fi
done
export BLOOD_HOME="${BLOOD_HOME:-$HOME/.blood}"
[ -z "${BLOOD_CC:-}" ] || export BLOOD_CC
# Windows writes C:/ in these, and a PATH there needs /c/.
for etch_file in "${LLD_DIR:-}" "$BLOOD_HOME/bin"; do
  [ -z "$etch_file" ] || PATH="$(cygpath -u "$etch_file" 2>/dev/null || echo "$etch_file"):$PATH"
done
export PATH
unset etch_here etch_main etch_file
