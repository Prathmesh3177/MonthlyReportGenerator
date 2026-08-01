import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Footer,
  PageNumber,
  ImageRun
} from 'docx';
import fs from 'fs';
import * as db from '../database/db';

export async function exportToDocx(
  reportTitle: string,
  sections: { label: string; type: string; content: string }[],
  outputPath: string,
  imagePaths: string[] = [],
  metadata?: { fields?: { label: string; value: string }[] }
): Promise<void> {
  const employeeName = metadata?.fields?.find((field) => /employee|name/i.test(field.label))?.value || db.getSetting('employee_name') || db.getSetting('user_name') || 'Employee';
  const generatedDate = new Date().toLocaleDateString();
  const filledFields = (metadata?.fields || []).filter((field) => field.value);

  const docChildren: Paragraph[] = [];

  // Header Title Block
  docChildren.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: reportTitle,
          bold: true,
          size: 32, // 16pt
          font: 'Calibri',
          color: '1A1A1A'
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `Prepared by: ${employeeName}   |   Date: ${generatedDate}`,
          italics: true,
          size: 20, // 10pt
          font: 'Calibri',
          color: '555555'
        })
      ]
    })
  );

  if (filledFields.length > 0) {
    const fieldLine = filledFields.map((field) => `${field.label}: ${field.value}`).join('   |   ');
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: fieldLine,
            size: 19,
            font: 'Calibri',
            color: '444444'
          })
        ]
      })
    );
  }

  // Sections
  sections.forEach((sec) => {
    // Section Heading
    docChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 300, after: 120 },
        children: [
          new TextRun({
            text: sec.label,
            bold: true,
            size: 28, // 14pt
            font: 'Calibri',
            color: '064E3B'
          })
        ]
      })
    );

    // Section Content
    if (sec.type === 'bullet_list') {
      const lines = (sec.content || '').split('\n').filter(Boolean);
      lines.forEach((line) => {
        const cleanLine = line.trim().replace(/^[-*•]\s*/, '');
        docChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: cleanLine,
                size: 22, // 11pt
                font: 'Calibri',
                color: '333333'
              })
            ]
          })
        );
      });
    } else {
      const lines = (sec.content || '').split('\n');
      lines.forEach((line) => {
        docChildren.push(
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: line,
                size: 22, // 11pt
                font: 'Calibri',
                color: '333333'
              })
            ]
          })
        );
      });
    }
  });

  // Attached Images Section (if present)
  if (imagePaths && imagePaths.length > 0) {
    docChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 120 },
        children: [
          new TextRun({
            text: 'Attached Task Screenshots',
            bold: true,
            size: 28,
            font: 'Calibri',
            color: '064E3B'
          })
        ]
      })
    );

    for (let i = 0; i < imagePaths.length; i++) {
      const imgPath = imagePaths[i];
      if (fs.existsSync(imgPath)) {
        try {
          const imgBuffer = fs.readFileSync(imgPath);
          docChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new ImageRun({
                  data: imgBuffer,
                  transformation: { width: 450, height: 260 },
                  type: 'png'
                })
              ]
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 300 },
              children: [
                new TextRun({
                  text: `Figure ${i + 1}: ${imgPath.split(/[/\\]/).pop() || 'Screenshot'}`,
                  italics: true,
                  size: 18,
                  font: 'Calibri',
                  color: '666666'
                })
              ]
            })
          );
        } catch (err) {
          console.error('Failed to embed image in DOCX:', err);
        }
      }
    }
  }

  // Document Assembly
  const doc = new Document({
    sections: [
      {
        properties: {},
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Generated by WorkLogger on ${generatedDate}  |  Page `,
                    size: 18,
                    font: 'Calibri',
                    color: '888888'
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 18,
                    font: 'Calibri',
                    color: '888888'
                  })
                ]
              })
            ]
          })
        },
        children: docChildren
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);
}
