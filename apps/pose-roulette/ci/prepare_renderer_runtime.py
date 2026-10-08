#!/usr/bin/env python3
"""Generate an isolated QA Android project; never modifies product sources."""
from pathlib import Path
import re
import shutil
import subprocess
import sys

source=Path(__file__).resolve().parents[1]
project=Path(sys.argv[1]).resolve()
# Repository location after placing this file at apps/pose-roulette/ci/.
product=source
subprocess.run([sys.executable,str(product/'ci/prepare.py'),str(project)],check=True)
gradle=project/'android/app/build.gradle.kts'
text=gradle.read_text()
assert 'testInstrumentationRunner' not in text,'Unexpected preconfigured runner'
text,count=re.subn(r'(defaultConfig\s*\{)',r'\1\n        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"',text,count=1)
assert count==1,'Generated defaultConfig not found'
text+='''\n// QA-only instrumentation dependencies.\ndependencies {\n    androidTestImplementation("androidx.test.ext:junit:1.2.1")\n    androidTestImplementation("androidx.test:runner:1.6.2")\n}\n'''
text=text.replace('applicationId = "space.phenotype.pose"','applicationId = "space.phenotype.pose.rendererqa"')
assert 'applicationId = "space.phenotype.pose.rendererqa"' in text,'QA package identity missing'
gradle.write_text(text)
manifest=project/'android/app/src/main/AndroidManifest.xml'
manifestText=manifest.read_text().replace('android:name=".MainActivity"','android:name="space.phenotype.pose.MainActivity"')
manifestText=manifestText.replace('android:label="Pose Roulette"','android:label="Pose Roulette renderer QA"')
manifest.write_text(manifestText)
destination=project/'android/app/src/androidTest/kotlin/space/phenotype/pose/RecapRendererSmokeTest.kt'
destination.parent.mkdir(parents=True,exist_ok=True)
shutil.copy2(product/'ci/androidTest/RecapRendererSmokeTest.kt',destination)
print('QA instrumentation source prepared. Actual runtime requires an eligible Android adb target.')
