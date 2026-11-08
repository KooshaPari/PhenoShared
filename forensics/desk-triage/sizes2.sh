#!/bin/bash
out=/root/sizes2.txt
: > "$out"
for p in /home/kooshapari/models /home/kooshapari/builds /home/kooshapari/mambaforge /home/kooshapari/go /home/kooshapari/agents_sandbox /var/lib/containers /home/kcode-run /home/kcode-run2 /home/ghrunner /srv/omni-test /root/builds /var/tmp /home/kooshapari/omniroute-witness-20261103; do
  if [ -e "$p" ]; then
    s=$(timeout 200 du -sx -m "$p" 2>/dev/null | cut -f1)
    echo "${s:-TIMEOUT} MB  $p" >> "$out"
  else
    echo "MISSING  $p" >> "$out"
  fi
done
for d in /home/kooshapari/omniroute-*-witness-* /home/kooshapari/herdr-pr8-validation-*; do
  [ -e "$d" ] || continue
  s=$(timeout 120 du -sx -m "$d" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $d" >> "$out"
done
echo DONE >> "$out"
