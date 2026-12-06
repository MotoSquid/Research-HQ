#!/usr/bin/env python3
"""Build a self-contained VSIX using only Python's standard library."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
pkg=json.loads((root/'package.json').read_text())
ns='http://schemas.microsoft.com/developer/vsx-schema/2011'
ET.register_namespace('',ns)
def tag(n):return '{'+ns+'}'+n
manifest=ET.Element(tag('PackageManifest'),Version='2.0.0')
meta=ET.SubElement(manifest,tag('Metadata'))
ET.SubElement(meta,tag('Identity'),Id=pkg['name'],Version=pkg['version'],Language='en-US',Publisher=pkg['publisher'])
ET.SubElement(meta,tag('DisplayName')).text=pkg['displayName']
ET.SubElement(meta,tag('Description')).text=pkg['description']
ET.SubElement(meta,tag('Categories')).text=','.join(pkg['categories'])
props=ET.SubElement(meta,tag('Properties'))
ET.SubElement(props,tag('Property'),Id='Microsoft.VisualStudio.Code.Engine',Value=pkg['engines']['vscode'])
ET.SubElement(props,tag('Property'),Id='Microsoft.VisualStudio.Code.ExtensionDependencies',Value='')
installation=ET.SubElement(manifest,tag('Installation'))
ET.SubElement(installation,tag('InstallationTarget'),Id='Microsoft.VisualStudio.Code')
ET.SubElement(manifest,tag('Dependencies'))
assets=ET.SubElement(manifest,tag('Assets'))
ET.SubElement(assets,tag('Asset'),Type='Microsoft.VisualStudio.Code.Manifest',Path='extension/package.json',Addressable='true')
types=ET.Element('Types',xmlns='http://schemas.openxmlformats.org/package/2006/content-types')
for ext,typ in [('json','application/json'),('js','application/javascript'),('py','text/plain'),('html','text/html'),('md','text/markdown'),('svg','image/svg+xml'),('png','image/png'),('gif','image/gif'),('vsixmanifest','text/xml')]:
    ET.SubElement(types,'Default',Extension=ext,ContentType=typ)
ET.SubElement(types,'Override',PartName='/extension/LICENSE',ContentType='text/plain')
files=['extension.js','view.html','oracle.js','package.json','README.md','LICENSE','media/hq.svg']
files += ['shared/'+p.name for p in sorted((root/'shared').iterdir()) if p.is_file() and p.suffix in ('.js','.py') and not p.name.endswith('.test.js')]
# Include README media so the packaged documentation is self-contained.
files += ['docs/assets/'+p.name for p in sorted((root/'docs/assets').iterdir()) if p.suffix in ('.svg','.png','.gif')]
out=root/'dist'/('research-hq-'+pkg['version']+'.vsix')
out.parent.mkdir(exist_ok=True)
with ZipFile(out,'w',ZIP_DEFLATED) as z:
    z.writestr('extension.vsixmanifest',ET.tostring(manifest,encoding='utf-8',xml_declaration=True))
    z.writestr('[Content_Types].xml',ET.tostring(types,encoding='utf-8',xml_declaration=True))
    for f in files:z.write(root/f,'extension/'+f)
with ZipFile(out) as z:
    assert z.testzip() is None
    assert json.loads(z.read('extension/package.json'))['version']==pkg['version']
    assert 'extension/shared/opencode-read.py' in z.namelist()
print('Verified package:',out.relative_to(root))
