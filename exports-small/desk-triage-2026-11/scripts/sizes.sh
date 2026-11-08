#!/bin/bash
out=/root/sizes.txt
: > "$out"
for p in /var/lib/containers /var/lib/docker /var/lib/dpkg /home/kooshapari /home/kcode-run /home/kcode-run2 /home/ghrunner /root/cov /root/builds /root/work /var/tmp /srv /var/log; do
  if [ -e "$p" ]; then
    s=$(du -sx -m "$p" 2>/dev/null | cut -f1)
    echo "${s:-ERR} MB  $p" >> "$out"
  else
    echo "MISSING  $p" >> "$out"
  fi
done
echo DONE >> "$out"
