# R&D Testing Lab

A lightweight browser dashboard for receiving incoming test parts, creating printable Code 39 barcode labels, tracking sample status, and exporting a sample register as an Excel workbook.

## Run

Open `index.html` in a modern browser. The dashboard works offline and creates `.xlsx` workbooks locally in the browser. Sample records are saved in that browser's local storage; they are not synced to other devices.

## Use

1. Select **Receive a part**, enter the part, supplier, lot, received-by name, quantity, and received date.
2. Save the sample. The dashboard creates a unique ID such as `TTR-20261213-001`, displays its barcode, and opens a print-ready label.
3. Use **Export Excel** to download all saved sample records as `R-and-D-Testing-Lab-Sample-Register.xlsx`.

The initial status is **Awaiting test**. Records stay in this browser; this starter does not include user accounts, shared storage, or status editing.
