#!/bin/bash
# Rebuild the host jar (classes + ECJ) used by the browser JVM.
set -e
cd "$(dirname "$0")/.."
export PATH=/workspace/tools/jdk-linux/bin:$PATH
rm -rf .tmp/classes .tmp/host build
mkdir -p .tmp/classes
javac -source 8 -target 8 -nowarn -encoding UTF-8 -d .tmp/classes $(find src/java -name "*.java")
cp -r .tmp/classes .tmp/host
python3 - <<'EOF'
import zipfile, os
z = zipfile.ZipFile('vendor/ecj-3.26.0.jar')
for name in z.namelist():
    if name.startswith('META-INF/') or name.endswith('/'):
        continue
    target = os.path.join('.tmp/host', name)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    open(target, 'wb').write(z.read(name))
EOF
mkdir -p build
jar cf build/ptc-host.jar -C .tmp/host .
echo "built build/ptc-host.jar"
