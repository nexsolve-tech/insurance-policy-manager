const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const files = fs.readdirSync(__dirname).filter(f => f.toLowerCase().endsWith('.pdf'));
const debugDir = path.join(__dirname, 'debug_extracted');
if (!fs.existsSync(debugDir)) fs.mkdirSync(debugDir);

async function inspectAll() {
  for (const file of files) {
    try {
      const fullPath = path.join(__dirname, file);
      const buf = fs.readFileSync(fullPath);
      const parser = new PDFParse({ data: buf });
      const textResult = await parser.getText();
      const txt = textResult.text;
      
      const txtPath = path.join(debugDir, `${file}.txt`);
      fs.writeFileSync(txtPath, txt, 'utf8');
      
      console.log(`[OK] ${file}: ${textResult.total || 0} pages, ${txt.length} chars written to ${file}.txt`);
    } catch (err) {
      console.error(`[FAIL] ${file}:`, err.message);
    }
  }
}

inspectAll();
