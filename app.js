"use strict";

const STORAGE_KEY = "jay-eknath-sample-lab-v1";
const LOCATIONS_KEY = "jay-eknath-storage-locations-v1";
const SHELVES = ["Top shelf", "Middle shelf", "Bottom shelf"];
const SLOTS_PER_SHELF = 10;
const CODE39 = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
  O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnnww", R: "wnnnnnnwn",
  S: "nnwnnnnwn", T: "nnnnwnnwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
  W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnwnnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn"
};
const STATUS_LABELS = { pending: "Awaiting test", testing: "Testing", completed: "Completed" };
const form = document.querySelector("#sample-form");
const dialog = document.querySelector("#sample-dialog");
const labelDialog = document.querySelector("#label-dialog");
const slotDialog = document.querySelector("#slot-dialog");
const toast = document.querySelector("#toast");
let samples = loadSamples();
let locations = loadLocations();
let activeLocation = locations[0];
let activeSlot = "";
let occupiedSampleId = "";
let rackAnimationTimer;
let toastTimer;

function loadSamples() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) throw new Error("Stored sample data is not a list.");
    return saved.filter((sample) => sample && typeof sample.id === "string");
  } catch (error) {
    console.error("Could not read saved samples.", error);
    return [];
  }
}

function loadLocations() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCATIONS_KEY) || '["Location 1"]');
    if (!Array.isArray(saved) || !saved.length || saved.some((location) => typeof location !== "string")) {
      throw new Error("Stored locations must be a non-empty list of names.");
    }
    return [...new Set(saved)];
  } catch (error) {
    console.error("Could not read saved storage locations.", error);
    return ["Location 1"];
  }
}

function saveLocations() {
  try {
    localStorage.setItem(LOCATIONS_KEY, JSON.stringify(locations));
  } catch (error) {
    console.error("Could not save storage locations.", error);
    showToast("Could not save the new location in this browser.");
    return false;
  }
  return true;
}

function saveSamples() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(samples));
  } catch (error) {
    console.error("Could not save samples.", error);
    showToast("Browser storage is full. Remove older records and try again.");
    return false;
  }
  return true;
}

function nextId() {
  const date = new Date();
  const stamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("");
  const prefix = `TTR-${stamp}-`;
  const serialNumbers = samples
    .filter((sample) => String(sample.id || "").startsWith(prefix))
    .map((sample) => /^TTR-\d{8}-(\d{3,})$/.exec(sample.id))
    .filter((match) => match)
    .map((match) => Number(match[1]));
  const count = serialNumbers.length ? Math.max(...serialNumbers) + 1 : 1;
  return `${prefix}${String(count).padStart(3, "0")}`;
}

function drawBarcode(svg, value, height = 48) {
  const text = value.toUpperCase();
  if ([...text].some((char) => !CODE39[char] || char === "*")) {
    throw new Error("The barcode ID contains unsupported characters.");
  }
  const modules = [];
  for (const char of `*${text}*`) {
    for (const [index, width] of [...CODE39[char]].entries()) {
      modules.push({ width: width === "w" ? 3 : 1, bar: index % 2 === 0 });
    }
    modules.push({ width: 1, bar: false });
  }
  const quietZone = 10;
  const totalWidth = modules.reduce((sum, item) => sum + item.width, 0) + quietZone * 2;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${totalWidth} ${height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  let x = quietZone;
  for (const module of modules) {
    if (module.bar) {
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", x);
      rect.setAttribute("y", "0");
      rect.setAttribute("width", module.width);
      rect.setAttribute("height", String(height));
      rect.setAttribute("fill", "#20243a");
      svg.append(rect);
    }
    x += module.width;
  }
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

function createCell(text, className) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function renderSamples() {
  const body = document.querySelector("#sample-table-body");
  const query = document.querySelector("#search-input").value.trim().toLowerCase();
  const filtered = samples.filter((sample) =>
    [sample.partNumber, sample.partName, sample.supplier, sample.receivedBy, sample.id, sample.lotNumber, sample.location]
      .some((value) => String(value || "").toLowerCase().includes(query))
  );
  body.replaceChildren();
  for (const sample of filtered.slice(0, 50)) {
    const row = document.createElement("tr");
    const partCell = document.createElement("td");
    const part = document.createElement("div");
    part.className = "part-cell";
    const icon = document.createElement("span");
    icon.className = "part-avatar";
    icon.textContent = sample.partNumber.slice(0, 2).toUpperCase();
    const details = document.createElement("span");
    details.className = "part-details";
    const name = document.createElement("strong");
    name.textContent = sample.partName;
    const number = document.createElement("span");
    number.textContent = `${sample.partNumber} · Unit ${sample.unitNumber || 1}`;
    details.append(name, number);
    part.append(icon, details);
    partCell.append(part);
    const locationCell = createCell("", "location-cell");
    if (sample.location) {
      const locationLink = document.createElement("button");
      locationLink.type = "button";
      locationLink.className = "location-link";
      locationLink.textContent = sample.location;
      locationLink.setAttribute("aria-label", `Find ${sample.id} at ${sample.location}`);
      locationLink.addEventListener("click", () => focusRackSlot(sample.location));
      locationCell.append(locationLink);
    } else {
      locationCell.textContent = "Unassigned";
    }
    row.append(partCell, createCell(sample.supplier), createCell(sample.receivedBy || "—"), locationCell, createCell(formatDate(sample.receivedDate)));
    row.draggable = !sample.location;
    if (row.draggable) {
      row.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", sample.id);
        event.dataTransfer.effectAllowed = "move";
        row.classList.add("dragging");
      });
      row.addEventListener("dragend", () => row.classList.remove("dragging"));
    }

    const statusCell = document.createElement("td");
    const status = document.createElement("select");
    status.className = `status status-${sample.status}`;
    status.classList.add("status-select");
    status.setAttribute("aria-label", `Update status for ${sample.id}`);
    for (const [value, label] of Object.entries(STATUS_LABELS)) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      status.append(option);
    }
    status.value = sample.status;
    status.addEventListener("change", () => {
      const previousStatus = sample.status;
      sample.status = status.value;
      if (!saveSamples()) sample.status = previousStatus;
      renderSamples();
    });
    statusCell.append(status);
    row.append(statusCell);

    const barcodeCell = document.createElement("td");
    const barcodeButton = document.createElement("button");
    barcodeButton.type = "button";
    barcodeButton.className = "barcode-button";
    barcodeButton.textContent = sample.id;
    barcodeButton.addEventListener("click", () => openLabel(sample));
    barcodeCell.append(barcodeButton);
    row.append(barcodeCell);
    body.append(row);
  }

  const hasSamples = samples.length > 0;
  const hasMatches = filtered.length > 0;
  document.querySelector("#empty-state").classList.toggle("visible", !hasMatches);
  document.querySelector("table").hidden = !hasMatches;
  if (hasSamples && !hasMatches) {
    document.querySelector("#empty-state strong").textContent = "No matching samples found";
    document.querySelector("#empty-state p").textContent = "Try another part number, supplier, or barcode ID.";
    document.querySelector("#empty-add-button").hidden = true;
  } else {
    document.querySelector("#empty-state strong").textContent = "No samples yet";
    document.querySelector("#empty-state p").textContent = "Select “Receive a part” to add an incoming part.";
    document.querySelector("#empty-add-button").hidden = false;
  }
  document.querySelector("#total-count").textContent = String(samples.length);
  document.querySelector("#pending-count").textContent = String(samples.filter((item) => item.status === "pending").length);
  document.querySelector("#testing-count").textContent = String(samples.filter((item) => item.status === "testing").length);
  document.querySelector("#completed-count").textContent = String(samples.filter((item) => item.status === "completed").length);
}

function getSlotKey(location, shelf, slotNumber) {
  return `${location} / Rack 1 / ${shelf} / Slot ${String(slotNumber).padStart(2, "0")}`;
}

function setRackOpen(open) {
  const rackShelves = document.querySelector("#rack-shelves");
  const toggle = document.querySelector("#rack-toggle");
  clearTimeout(rackAnimationTimer);
  if (open) {
    rackShelves.classList.remove("closing");
    rackShelves.classList.add("open");
    toggle.setAttribute("aria-expanded", "true");
    document.querySelector("#rack-action-text").textContent = "TAP TO CLOSE";
    document.querySelector("#rack-foot-hint").textContent = "Tap an empty slot or drop a sample here";
    return;
  }
  rackShelves.classList.remove("open");
  rackShelves.classList.add("closing");
  toggle.setAttribute("aria-expanded", "false");
  document.querySelector("#rack-action-text").textContent = "TAP TO OPEN · CAPACITY 30";
  document.querySelector("#rack-foot-hint").textContent = "Open the rack to view its three shelves";
  rackAnimationTimer = setTimeout(() => rackShelves.classList.remove("closing"), 650);
}

function focusRackSlot(locationKey) {
  const locationName = locationKey.split(" / Rack 1 / ")[0];
  if (!locations.includes(locationName)) {
    showToast("This sample points to a location that is not available.");
    return;
  }
  activeLocation = locationName;
  renderStorage();
  setRackOpen(true);
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.hash === "#storage"));
  history.replaceState(null, "", "#storage");
  document.querySelector("#storage").scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => {
    const slot = [...document.querySelectorAll(".rack-slot")].find((button) => button.dataset.locationKey === locationKey);
    if (!slot) return;
    slot.scrollIntoView({ behavior: "smooth", block: "center" });
    slot.classList.remove("location-highlight");
    void slot.offsetWidth;
    slot.classList.add("location-highlight");
    setTimeout(() => slot.classList.remove("location-highlight"), 2400);
  }, 820);
}

function assignSampleToSlot(sampleId, locationKey) {
  const sample = samples.find((item) => item.id === sampleId);
  if (!sample || sample.location) {
    showToast("That sample is no longer available to assign.");
    return false;
  }
  if (samples.some((item) => item.location === locationKey)) {
    showToast("That rack slot is already occupied.");
    renderStorage();
    return false;
  }
  sample.location = locationKey;
  if (!saveSamples()) {
    delete sample.location;
    return false;
  }
  renderSamples();
  renderStorage();
  showToast(`${sample.id} assigned to ${locationKey}.`);
  return true;
}

function renderStorage() {
  const tabs = document.querySelector("#location-tabs");
  tabs.replaceChildren();
  for (const location of locations) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = `location-tab${location === activeLocation ? " active" : ""}`;
    tab.textContent = location;
    tab.setAttribute("aria-pressed", String(location === activeLocation));
    tab.addEventListener("click", () => {
      activeLocation = location;
      renderStorage();
    });
    tabs.append(tab);
  }

  const prefix = `${activeLocation} / Rack 1 /`;
  const occupied = samples.filter((sample) => String(sample.location || "").startsWith(prefix)).length;
  document.querySelector("#active-location-name").textContent = activeLocation;
  document.querySelector("#location-capacity").textContent = `${occupied} / ${SHELVES.length * SLOTS_PER_SHELF} occupied`;
  const state = document.querySelector("#location-state");
  state.textContent = occupied === 0 ? "EMPTY" : occupied === SHELVES.length * SLOTS_PER_SHELF ? "FULL" : "IN USE";
  state.className = `location-state${occupied === 0 ? " empty" : occupied === SHELVES.length * SLOTS_PER_SHELF ? " full" : ""}`;

  const rack = document.querySelector("#rack-shelves");
  rack.replaceChildren();
  for (const [shelfIndex, shelf] of SHELVES.entries()) {
    const row = document.createElement("div");
    row.className = "rack-shelf-row";
    row.style.setProperty("--shelf-index", String(shelfIndex));
    row.style.setProperty("--open-delay", `${(SHELVES.length - shelfIndex - 1) * 120}ms`);
    row.style.setProperty("--close-delay", `${shelfIndex * 120}ms`);
    const label = document.createElement("div");
    label.className = `shelf-label shelf-label-${shelfIndex}`;
    const shelfName = document.createElement("strong");
    shelfName.textContent = shelf;
    const shelfCount = document.createElement("span");
    const shelfOccupied = samples.filter((sample) => String(sample.location || "").startsWith(`${prefix}${shelf} /`)).length;
    shelfCount.textContent = `${shelfOccupied} / ${SLOTS_PER_SHELF}`;
    label.append(shelfName, shelfCount);

    const slots = document.createElement("div");
    slots.className = "rack-slots";
    for (let slotNumber = 1; slotNumber <= SLOTS_PER_SHELF; slotNumber++) {
      const locationKey = getSlotKey(activeLocation, shelf, slotNumber);
      const sample = samples.find((item) => item.location === locationKey);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `rack-slot${sample ? " occupied" : ""}`;
      button.dataset.locationKey = locationKey;
      button.setAttribute("aria-label", sample
        ? `${locationKey}, occupied by ${sample.id}`
        : `${locationKey}, empty. Assign a sample.`);
      const slotNumberLabel = document.createElement("span");
      slotNumberLabel.className = "slot-number";
      slotNumberLabel.textContent = String(slotNumber).padStart(2, "0");
      button.append(slotNumberLabel);
      if (sample) {
        const idLabel = document.createElement("span");
        idLabel.className = "slot-sample-id";
        idLabel.textContent = sample.id.slice(-3);
        button.append(idLabel);
        button.title = `${sample.partName} · ${sample.id}`;
      } else {
        const plus = document.createElement("span");
        plus.className = "slot-plus";
        plus.textContent = "+";
        button.append(plus);
        button.title = "Assign a sample to this slot";
      }
      button.addEventListener("click", () => openRackSlot(locationKey));
      button.addEventListener("dragover", (event) => {
        if (sample) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        button.classList.add("drag-over");
      });
      button.addEventListener("dragleave", () => button.classList.remove("drag-over"));
      button.addEventListener("drop", (event) => {
        event.preventDefault();
        button.classList.remove("drag-over");
        assignSampleToSlot(event.dataTransfer.getData("text/plain"), locationKey);
      });
      slots.append(button);
    }
    const drawer = document.createElement("div");
    drawer.className = "rack-shelf-drawer";
    drawer.append(label, slots);
    row.append(drawer);
    rack.append(row);
  }
}

function openRackSlot(locationKey) {
  activeSlot = locationKey;
  const occupant = samples.find((sample) => sample.location === locationKey);
  document.querySelector("#slot-dialog-location").textContent = locationKey;
  document.querySelector("#slot-dialog-title").textContent = occupant ? "Sample stored here" : "Assign a sample";
  document.querySelector("#slot-assign-form").hidden = Boolean(occupant);
  document.querySelector("#occupied-slot-details").hidden = !occupant;
  if (occupant) {
    occupiedSampleId = occupant.id;
    document.querySelector("#occupied-sample-id").textContent = occupant.id;
    document.querySelector("#occupied-sample-name").textContent = `${occupant.partName} · ${occupant.partNumber}`;
  } else {
    occupiedSampleId = "";
    const select = document.querySelector("#slot-sample-select");
    select.replaceChildren();
    const unassigned = samples.filter((sample) => !sample.location);
    for (const sample of unassigned) {
      const option = document.createElement("option");
      option.value = sample.id;
      option.textContent = `${sample.id} — ${sample.partName} (${sample.partNumber})`;
      select.append(option);
    }
    document.querySelector("#slot-empty-message").hidden = unassigned.length > 0;
    document.querySelector("#assign-slot-button").disabled = unassigned.length === 0;
  }
  slotDialog.showModal();
}

function openForm() {
  form.reset();
  form.elements.receivedDate.value = new Date().toISOString().slice(0, 10);
  document.querySelector("#form-error").textContent = "";
  refreshBarcodePreview();
  dialog.showModal();
  form.elements.partNumber.focus();
}

function refreshBarcodePreview() {
  const id = nextId();
  document.querySelector("#next-barcode-id").textContent = id;
  drawBarcode(document.querySelector("#preview-barcode"), id, 42);
}

function openLabel(sample) {
  document.querySelector("#label-part").textContent = `${sample.partName} (${sample.partNumber})`;
  const labelDetails = [];
  if (sample.lotNumber) labelDetails.push(`Lot / batch: ${sample.lotNumber}`);
  if (sample.location) labelDetails.push(sample.location);
  document.querySelector("#label-description").textContent = labelDetails.join(" · ") || "Sample received for testing";
  document.querySelector("#label-id").textContent = sample.id;
  document.querySelector("#label-supplier").textContent = sample.supplier;
  document.querySelector("#label-received-by").textContent = `Received by: ${sample.receivedBy || "—"}`;
  document.querySelector("#label-date").textContent = formatDate(sample.receivedDate);
  drawBarcode(document.querySelector("#label-barcode"), sample.id, 95);
  labelDialog.showModal();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", "\"": "&quot;"
  })[char]);
}

function columnName(index) {
  let name = "";
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    name = String.fromCharCode(65 + (value - 1) % 26) + name;
  }
  return name;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const encoder = new TextEncoder();
  const localRecords = [];
  const centralRecords = [];
  let offset = 0;
  for (const [filename, contents] of entries) {
    const name = encoder.encode(filename);
    const data = encoder.encode(contents);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x21, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    local.set(name, 30);
    localRecords.push(local, data);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x21, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    central.set(name, 46);
    centralRecords.push(central);
    offset += local.length + data.length;
  }

  const centralSize = centralRecords.reduce((sum, record) => sum + record.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  return new Blob([...localRecords, ...centralRecords, end], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
}

function makeWorkbook(rows) {
  const headers = Object.keys(rows[0]);
  const widths = headers.map((header, index) => {
    const widest = Math.max(header.length, ...rows.map((row) => String(Object.values(row)[index] ?? "").length));
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(Math.max(widest + 2, 14), 42)}" customWidth="1"/>`;
  }).join("");
  const allRows = [headers, ...rows.map((row) => Object.values(row))];
  const sheetRows = allRows.map((cells, rowIndex) => {
    const cellXml = cells.map((value, colIndex) => {
      const ref = `${columnName(colIndex)}${rowIndex + 1}`;
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cellXml}</row>`;
  }).join("");
  const lastColumn = columnName(headers.length - 1);
  const lastRow = allRows.length;
  const files = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Samples" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths}</cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:${lastColumn}${lastRow}"/></worksheet>`]
  ];
  return makeZip(files);
}

function exportExcel() {
  if (!samples.length) {
    showToast("Add at least one sample before exporting.");
    return;
  }
  const rows = samples.map((sample) => ({
    "Barcode ID": sample.id,
    "Part Number": sample.partNumber,
    "Part Name": sample.partName,
    Supplier: sample.supplier,
    "Lot / Batch Number": sample.lotNumber,
    "Received By": sample.receivedBy,
    Location: sample.location || "Unassigned",
    "Quantity Received": sample.quantity,
    "Unit Number": sample.unitNumber || 1,
    "Received Date": sample.receivedDate,
    "Testing Status": STATUS_LABELS[sample.status] || STATUS_LABELS.pending,
    "Testing Notes": sample.notes
  }));
  const blob = makeWorkbook(rows);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "R-and-D-Testing-Lab-Sample-Register.xlsx";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Your Excel file is downloading.");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const quantity = Number(values.get("quantity"));
  const common = {
    partNumber: String(values.get("partNumber")).trim(),
    partName: String(values.get("partName")).trim(),
    supplier: String(values.get("supplier")).trim(),
    lotNumber: String(values.get("lotNumber")).trim(),
    receivedBy: String(values.get("receivedBy")).trim(),
    receivedDate: String(values.get("receivedDate")),
    notes: String(values.get("notes")).trim(),
  };
  if (!common.partNumber || !common.partName || !common.supplier || !common.receivedBy || !Number.isInteger(quantity) || quantity < 1) {
    document.querySelector("#form-error").textContent = "Check the required details. Quantity must be at least 1.";
    return;
  }
  const created = [];
  for (let unit = 1; unit <= quantity; unit++) {
    created.push({
      ...common,
      id: nextId(),
      quantity: 1,
      unitNumber: unit,
      status: "pending",
      createdAt: new Date().toISOString()
    });
    samples = [created.at(-1), ...samples];
  }
  if (!saveSamples()) {
    samples = samples.filter((sample) => !created.some((createdSample) => createdSample.id === sample.id));
    return;
  }
  dialog.close();
  renderSamples();
  openLabel(created[0]);
  showToast(`${created.length} sample${created.length > 1 ? "s" : ""} saved with unique barcodes.`);
});

document.querySelector("#slot-assign-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const sample = samples.find((item) => item.id === document.querySelector("#slot-sample-select").value);
  if (!sample || !assignSampleToSlot(sample.id, activeSlot)) return;
  slotDialog.close();
});

document.querySelector("#remove-from-slot-button").addEventListener("click", () => {
  const sample = samples.find((item) => item.id === occupiedSampleId);
  if (!sample) {
    slotDialog.close();
    return;
  }
  const previousLocation = sample.location;
  delete sample.location;
  if (!saveSamples()) {
    sample.location = previousLocation;
    return;
  }
  slotDialog.close();
  renderSamples();
  renderStorage();
  showToast(`${sample.id} removed from its rack slot.`);
});

document.querySelector("#print-stored-label-button").addEventListener("click", () => {
  const sample = samples.find((item) => item.id === occupiedSampleId);
  if (!sample) return;
  slotDialog.close();
  openLabel(sample);
});

document.querySelector("#add-location-button").addEventListener("click", () => {
  const numbers = locations
    .map((location) => /^Location (\d+)$/.exec(location))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  const nextNumber = numbers.length ? Math.max(...numbers) + 1 : 1;
  const location = `Location ${nextNumber}`;
  locations.push(location);
  if (!saveLocations()) {
    locations.pop();
    return;
  }
  activeLocation = location;
  renderStorage();
  showToast(`${location} added with 30 empty rack slots.`);
});

document.querySelector("#rack-toggle").addEventListener("click", () => {
  setRackOpen(!document.querySelector("#rack-shelves").classList.contains("open"));
});

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("en-IN", {
  weekday: "short", day: "2-digit", month: "short", year: "numeric"
}).format(new Date());
document.querySelector("#new-sample-button").addEventListener("click", openForm);
document.querySelector("#empty-add-button").addEventListener("click", openForm);
for (const link of document.querySelectorAll(".nav-link")) {
  link.addEventListener("click", (event) => {
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.toggle("active", item === link));
    if (link.hash === "#intake") {
      event.preventDefault();
      openForm();
    }
  });
}
document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
document.querySelector("#cancel-dialog").addEventListener("click", () => dialog.close());
document.querySelector("#search-input").addEventListener("input", renderSamples);
document.querySelector("#export-button").addEventListener("click", exportExcel);
document.querySelector("#close-label").addEventListener("click", () => labelDialog.close());
document.querySelector("#close-label-bottom").addEventListener("click", () => labelDialog.close());
document.querySelector("#close-slot-dialog").addEventListener("click", () => slotDialog.close());
document.querySelector("#cancel-slot-dialog").addEventListener("click", () => slotDialog.close());
document.querySelector("#print-label").addEventListener("click", () => window.print());
renderSamples();
renderStorage();
