import { writeFileSync } from 'node:fs';
writeFileSync(
  'lib/preview.generated.ts',
  "import 'server-only';\nexport const previewKey:string='';\nexport const snapshot:string='';\n",
);
