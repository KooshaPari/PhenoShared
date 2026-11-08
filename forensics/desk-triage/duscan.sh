#!/bin/bash
du -x --max-depth=2 / 2>/dev/null | sort -rn > /root/du-report.txt
echo DONE >> /root/du-report.txt
