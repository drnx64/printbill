/**
 * Invoice Rendering & Exports
 */

function updateInvoicePreview() {
  applyUnitPriceVisibility();
  updateInvoiceHeader();
  updateInvoiceLineItems();
  updateInvoiceTotals();
  updateInvoiceRemarks();

  // Set QR Code
  const qrImg = el("inv-qr-image");
  const qrContainer = el("inv-qr-container");
  if (qrImg && qrContainer) {
    if (state.qrCode) {
      if (qrImg.getAttribute("src") !== state.qrCode) qrImg.src = state.qrCode;
      const qrSize = `${INVOICE_QR_SIZE_PX}px`;
      if (qrImg.style.width !== qrSize) qrImg.style.width = qrSize;
      if (qrImg.style.height !== qrSize) qrImg.style.height = qrSize;
      if (qrContainer.style.display !== "flex") qrContainer.style.display = "flex";
    } else if (qrContainer.style.display !== "none") {
      qrContainer.style.display = "none";
    }
  }

  // ─── Dynamic Portrait Adjustment ───
  const preview = el("invoice-preview");
  const width = preview.offsetWidth || INVOICE_EXPORT_WIDTH_PX;
  const itemCount = state.fileItems.length;

  const minPortraitHeight = width * 1.35;
  const itemHeightBuffer =
    itemCount > 0 ? 400 + itemCount * 40 : minPortraitHeight;

  const nextMinHeight = `${Math.max(minPortraitHeight, itemHeightBuffer)}px`;
  if (preview.style.minHeight !== nextMinHeight) {
    preview.style.minHeight = nextMinHeight;
  }

  scheduleSettingsPersist();
}

function applyUnitPriceVisibility() {
  const preview = el("invoice-preview");
  if (!preview) return;
  preview.classList.toggle("hide-unit-price", !state.settings.showUnitPrice);
  preview.classList.toggle("hide-mode-col", !state.settings.showModeOnInvoice);
}

function updateInvoiceHeader() {
  el("inv-ref").textContent = `REF# ${state.invoiceRef}`;
  el("inv-date").textContent = `DATE: ${state.invoiceDate}`;
}

const INVOICE_MODE_INFO = {
  bw: { label: "B&W", color: "var(--text-3)" },
  bw_image: { label: "B&W+Img", color: "var(--text-2)" },
  color_small: { label: "Small Color", color: "var(--blue)" },
  color_partial: { label: "Partial Color", color: "var(--amber)" },
  color_full: { label: "Full Color", color: "var(--accent)" },
  color: { label: "Color", color: "var(--blue)" }, // fallback
};

function updateInvoiceLineItems() {
  const tbody = el("inv-items-body");
  if (!tbody) return;

  if (state.fileItems.length === 0) {
    if (tbody.dataset.renderSignature !== "empty") {
      tbody.innerHTML =
        '<tr><td colspan="7" style="text-align:center;padding:48px;color:#a09a94;font-size:12px">Upload files to see line items</td></tr>';
      tbody.dataset.renderSignature = "empty";
    }
    return;
  }

  // Skip the full table rebuild when nothing shown on the invoice changed.
  const signature = state.fileItems
    .map((item) =>
      [
        item.fileName,
        item.paperSize,
        item.colorMode,
        item.pages,
        item.copies,
        item.unitPrice,
        item.isManual ? 1 : 0,
      ].join("\u0001"),
    )
    .join("\u0002");
  if (tbody.dataset.renderSignature === signature) return;
  tbody.dataset.renderSignature = signature;

  const fragment = document.createDocumentFragment();
  for (const item of state.fileItems) {
    const total = computeItemTotal(item);
    const tr = document.createElement("tr");

    const sizeLabel = PAPER_SIZE_LABELS[item.paperSize] || "Short";
    const modeInfo = INVOICE_MODE_INFO[item.colorMode] || INVOICE_MODE_INFO.bw;

    tr.innerHTML = `
      <td class="inv-item-name">${truncateText(item.fileName, 32)}${item.isManual ? ' <span style="font-size:9px;color:#a09a94">[manual]</span>' : ""}</td>
      <td class="inv-size">${sizeLabel}</td>
      <td class="inv-mode inv-mode-col"><span style="color:${modeInfo.color};font-weight:600">${modeInfo.label}</span></td>
      <td class="inv-num">${item.pages}</td>
      <td class="inv-num">${item.copies}</td>
      <td class="inv-price inv-unit-col">${formatPeso(item.unitPrice)}</td>
      <td class="inv-total">${formatPeso(total)}</td>
    `;
    fragment.appendChild(tr);
  }
  tbody.replaceChildren(fragment);
}

function updateInvoiceTotals() {
  const totals = computeGrandTotal();

  el("inv-subtotal").textContent = formatPeso(totals.subtotal);

  const grandEl = el("inv-grand-total");
  const prevText = grandEl.textContent;
  grandEl.textContent = formatPeso(totals.grandTotal);

  if (prevText !== grandEl.textContent) {
    grandEl.style.transition = "color 0.3s";
    grandEl.style.color = "var(--green)";
    setTimeout(() => {
      grandEl.style.color = "";
    }, 400);
  }

  const discountRow = el("inv-discount-row");
  const discountedRow = el("inv-discounted-row");
  const taxRow = el("inv-tax-row");

  if (totals.activeTier) {
    discountRow.style.display = "flex";
    discountedRow.style.display = "flex";
    el("inv-discount-label").textContent =
      `Discount (${totals.activeTier.discountPct}%)`;
    el("inv-discount-val").textContent = `−${formatPeso(totals.discountAmt)}`;
    el("inv-discounted-val").textContent = formatPeso(totals.discountedPrice);
  } else {
    discountRow.style.display = "none";
    discountedRow.style.display = "none";
  }

  if (state.settings.isTaxEnabled && state.settings.isVatVisibleOnInvoice) {
    taxRow.style.display = "flex";
    el("inv-tax-label").textContent = `Tax / VAT (${state.settings.taxRate}%)`;
    el("inv-tax-val").textContent = formatPeso(totals.taxAmt);
  } else {
    taxRow.style.display = "none";
  }
}

function updateInvoiceRemarks() {
  const text = el("remarks").value.trim();
  const block = el("inv-remarks-block");
  const textEl = el("inv-remarks-text");
  block.style.display = text ? "block" : "none";
  textEl.textContent = text;
}

async function captureInvoiceCanvas() {
  const previewEl = el("invoice-preview");
  const clone = previewEl.cloneNode(true);

  clone.style.boxShadow = "none";
  clone.style.borderRadius = "0";
  clone.style.margin = "0";
  clone.style.width = `${INVOICE_EXPORT_WIDTH_PX}px`;
  clone.style.height = "auto";
  clone.style.minHeight = "auto";

  const container = document.createElement("div");
  container.setAttribute("data-theme", "light");
  container.style.cssText = [
    "position:fixed",
    "top:-99999px",
    "left:-99999px",
    `width:${INVOICE_EXPORT_WIDTH_PX}px`,
    "height:auto",
    "overflow:visible",
    "z-index:-1",
    "background:#ffffff",
    "padding:0",
    "margin:0",
  ].join(";");

  container.appendChild(clone);
  document.body.appendChild(container);

  try {
    const images = clone.getElementsByTagName("img");
    await Promise.all(
      Array.from(images).map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      }),
    );

    const canvas = await html2canvas(container, {
      scale: COPY_IMAGE_SCALE,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: INVOICE_EXPORT_WIDTH_PX,
    });
    return canvas;
  } finally {
    document.body.removeChild(container);
  }
}

async function copyInvoiceAsImageAsync() {
  try {
    setStatus("Capturing…", "analyzing");
    const canvas = await captureInvoiceCanvas();
    await attemptCopyCanvasToClipboard(canvas);
    setStatus("Copied!", "copied");
    setTimeout(() => setStatus("Ready"), 2000);
  } catch {
    setStatus("Ready");
    showToast("Failed to capture invoice", "error");
  }
}

async function attemptCopyCanvasToClipboard(canvas, opts = {}) {
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );

  if (navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      showToast("✓ Copied to clipboard!", "success");
      return true;
    } catch {
      // Fall through
    }
  }

  if (opts.skipDownloadFallback) return false;
  triggerPngDownload(canvas);
  showToast("📥 Saved as PNG (clipboard unavailable)", "info");
  return false;
}

function triggerPngDownload(canvas) {
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().slice(0, 10);
  link.download = `invoice-${state.invoiceRef}-${dateStr}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

async function saveAsPngAsync() {
  try {
    const canvas = await captureInvoiceCanvas();
    triggerPngDownload(canvas);
    showToast("📥 Invoice saved as PNG", "info");
  } catch {
    showToast("Failed to save PNG", "error");
  }
}

// ─── Auto-save invoice image (File System Access → Downloads fallback) ──────

function sanitizeFilename(name) {
  return (
    String(name || "")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "invoice"
  );
}

function supportsFileSystemAccess() {
  return typeof window.showDirectoryPicker === "function";
}

async function chooseSaveFolder() {
  if (!supportsFileSystemAccess()) {
    showToast("Folder picker not available in this browser", "error");
    return;
  }
  try {
    const handle = await window.showDirectoryPicker({
      id: "printbill-save",
      mode: "readwrite",
      startIn: "documents",
    });
    await writeDb(STORAGE_KEYS.saveFolder, handle);
    await updateSaveFolderStatus();
    showToast(`✓ Saving to ${handle.name || "folder"}\\Printing`, "success");
  } catch {
    /* user cancelled the picker */
  }
}

async function clearSaveFolder() {
  await writeDb(STORAGE_KEYS.saveFolder, null);
  await updateSaveFolderStatus();
  showToast("Save folder cleared — images go to Downloads\\Printing", "info");
}

async function updateSaveFolderStatus() {
  const status = el("save-folder-status");
  if (!status) return;
  if (!supportsFileSystemAccess()) {
    status.textContent = "Not supported — images save via download";
    return;
  }
  let handle = null;
  try {
    handle = await readDb(STORAGE_KEYS.saveFolder, null);
  } catch {
    handle = null;
  }
  if (!handle) {
    status.textContent = "Not set — saves to Downloads\\Printing";
    return;
  }
  let perm = "prompt";
  try {
    perm = await handle.queryPermission({ mode: "readwrite" });
  } catch {
    perm = "prompt";
  }
  status.textContent =
    perm === "granted"
      ? `${handle.name || "folder"}\\Printing ✓`
      : `${handle.name || "folder"}\\Printing — will ask to re-approve on next order`;
}

// Called directly from the Place Order click while the browser's transient user
// activation is still alive, so a lost folder permission (e.g. after a Chrome
// restart) can be re-granted with one prompt instead of falling back silently.
async function ensureSaveFolderPermission() {
  let handle = null;
  try {
    handle = await readDb(STORAGE_KEYS.saveFolder, null);
  } catch {
    return false;
  }
  if (!handle) return false;
  try {
    if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") {
      return true;
    }
    return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

function canvasToJpegBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
}

// Saves `${transactionId}-${customerName}.jpg`. Returns { location, path,
// folderConfigured } or null on failure. Never throws — an unsaved image must
// not block order placement.
async function writeInvoiceImageAsync(canvas, transactionId, customerName) {
  const filename = sanitizeFilename(`${transactionId}-${customerName}`);
  let handle = null;
  try {
    handle = await readDb(STORAGE_KEYS.saveFolder, null);
  } catch {
    handle = null;
  }

  if (handle) {
    let granted = false;
    try {
      granted = (await handle.queryPermission({ mode: "readwrite" })) === "granted";
    } catch {
      granted = false;
    }
    if (granted) {
      try {
        const dir = await handle.getDirectoryHandle("Printing", { create: true });
        const fileHandle = await dir.getFileHandle(`${filename}.jpg`, {
          create: true,
        });
        const writable = await fileHandle.createWritable();
        await writable.write(await canvasToJpegBlob(canvas));
        await writable.close();
        return {
          location: "folder",
          path: `${handle.name || "folder"}\\Printing\\${filename}.jpg`,
          folderConfigured: true,
        };
      } catch (err) {
        console.warn("Folder save failed — falling back to download", err);
      }
    }
  }

  const blob = await canvasToJpegBlob(canvas);
  const blobUrl = URL.createObjectURL(blob);
  try {
    if (
      typeof chrome !== "undefined" &&
      chrome.downloads &&
      chrome.downloads.download
    ) {
      await chrome.downloads.download({
        url: blobUrl,
        filename: `Printing/${filename}.jpg`,
        conflictAction: "uniquify",
        saveAs: false,
      });
      return {
        location: "downloads",
        path: `Downloads\\Printing\\${filename}.jpg`,
        folderConfigured: !!handle,
      };
    }
    const link = document.createElement("a");
    link.download = `${filename}.jpg`;
    link.href = blobUrl;
    link.click();
    return {
      location: "downloads",
      path: `${filename}.jpg`,
      folderConfigured: !!handle,
    };
  } catch (err) {
    console.error("Invoice image download failed", err);
    return null;
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }
}

// Order flow: capture once, save JPG to disk, then copy PNG to clipboard.
async function finalizeOrderImageAsync() {
  const canvas = await captureInvoiceCanvas();
  let savedInfo = null;
  try {
    savedInfo = await writeInvoiceImageAsync(
      canvas,
      state.invoiceRef,
      state.customerName || "Walk-in",
    );
  } catch (err) {
    console.error("Invoice image save failed", err);
  }
  const copied = await attemptCopyCanvasToClipboard(canvas, {
    skipDownloadFallback: true,
  });
  if (!copied) {
    showToast("ℹ Couldn't copy to clipboard — image saved to file", "info");
  }
  return savedInfo;
}

function printInvoice() {
  window.print();
}

function copyInvoiceAsText() {
  try {
    const lines = [];
    lines.push(`INVOICE — REF# ${state.invoiceRef}`);
    lines.push(`Date: ${state.invoiceDate}`);
    lines.push("");

    for (const item of state.fileItems) {
      const sizeLabel = PAPER_SIZE_LABELS[item.paperSize] || "Short";
      const modeLabel = COLOR_MODE_LONG_LABELS[item.colorMode] || "B&W";
      const total = computeItemTotal(item);
      const unitPart = state.settings.showUnitPrice ? ` @ ${formatPeso(item.unitPrice)}/pg` : "";
      lines.push(`${item.fileName} | ${sizeLabel} | ${modeLabel} | ${item.pages}pg × ${item.copies}qty${unitPart} | ${formatPeso(total)}`);
    }

    lines.push("");
    const totals = computeGrandTotal();
    lines.push(`Subtotal: ${formatPeso(totals.subtotal)}`);

    if (totals.activeTier) {
      lines.push(`Discount (${totals.activeTier.discountPct}%): −${formatPeso(totals.discountAmt)}`);
      lines.push(`Discounted: ${formatPeso(totals.discountedPrice)}`);
    }

    if (state.settings.isTaxEnabled) {
      lines.push(`Tax (${state.settings.taxRate}%): ${formatPeso(totals.taxAmt)}`);
    }

    lines.push(`Grand Total: ${formatPeso(totals.grandTotal)}`);

    const remarks = el("remarks")?.value.trim();
    if (remarks) {
      lines.push("");
      lines.push(`Remarks: ${remarks}`);
    }

    const text = lines.join("\n");

    navigator.clipboard.writeText(text).then(() => {
      showToast("Copied invoice as text!", "success");
    }).catch(() => {
      showToast("Failed to copy text", "error");
    });
  } catch {
    showToast("Failed to copy as text", "error");
  }
}

function startNewInvoice() {
  clearAllInvoiceData();
  state.invoiceRef = generateRef();
  state.invoiceDate = formatDate(new Date());
  updateInvoicePreview();
  showToast("New invoice started", "info");
}

function clearAllInvoiceData() {
  state.fileItems = [];
  state.nextItemId = 1;
  state._lastRemoved = null;
  el("file-table-body").innerHTML = "";
  el("file-table-container").style.display = "none";
  const expressCard = el("express-card");
  if (expressCard) expressCard.style.display = "none";
  showFullDropZone();
  el("remarks").value = "";
  updateTotals();
  updateInvoicePreview();
}

function focusPrimaryAction() {
  const compact = el("drop-zone-compact");
  const full = el("drop-zone");
  if (compact && compact.style.display !== "none") {
    compact.focus();
  } else if (full) {
    full.focus();
  }
}

function placeOrder() {
  if (state._isPlacing) return;
  if (state.fileItems.length === 0) {
    showToast("Please upload at least one file before placing an order.", "error");
    el("drop-zone").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const hasUnfilledPages = state.fileItems.some((i) => i.needsPageEntry || i.pages < 1);
  if (hasUnfilledPages) {
    showToast("Please enter page counts for all items before placing an order.", "error");
    return;
  }

  const totals = computeGrandTotal();
  
  // Prompt for Customer Name
  showModal({
    title: "Customer Name",
    bodyHtml: `
      <div class="field-row">
        <label class="field-label" for="customer-name-input">Enter customer name to proceed</label>
        <input type="text" id="customer-name-input" class="field-input" placeholder="e.g. Juan Dela Cruz" list="customer-names-list" autofocus />
        <datalist id="customer-names-list"></datalist>
      </div>
      <div style="margin-top:12px;font-size:12px;color:var(--text-2)">Total to collect: <span style="color:var(--text-1);font-weight:700">${formatPeso(totals.grandTotal)}</span></div>
    `,
    type: "confirm",
    confirmText: "Place Order",
    onConfirm: async () => {
      // Re-grant folder access while this click's user activation is still alive
      await ensureSaveFolderPermission();
      await executeOrderPlacement();
    }
  });

  async function executeOrderPlacement() {
    if (state._isPlacing) return;
    state._isPlacing = true;
    const nameInput = el("customer-name-input");
    if (nameInput) nameInput.disabled = true;
    state.customerName = nameInput ? nameInput.value.trim() : "Walk-in";

    closeModal(); // Close the name modal
    showProcessing("Placing order...");
    showProcessingProgress();
    updateProcessingProgress(10, 100, "Updating statistics...");

    try {
    // Update Cumulative Stats
    for (const item of state.fileItems) {
      const totalPages = item.pages * item.copies;
      if (item.paperSize === "long") state.cumulativeStats.pagesLong += totalPages;
      else if (item.paperSize === "a4") state.cumulativeStats.pagesA4 += totalPages;
      else state.cumulativeStats.pagesShort += totalPages;
    }
    state.cumulativeStats.totalRevenue += totals.grandTotal;
    state.cumulativeStats.totalOrders += 1;
    
    await writeDb(STORAGE_KEYS.cumulativeStats, state.cumulativeStats);
    
    updateProcessingProgress(30, 100, "Saving to history...");
    saveInvoiceToRecentHistory();

    if (state.customerName && state.customerName !== "Walk-in") {
      const names = await readDb(STORAGE_KEYS.customerNames, []);
      if (!names.includes(state.customerName)) {
        names.push(state.customerName);
        await writeDb(STORAGE_KEYS.customerNames, names);
      }
    }

    updateProcessingProgress(40, 100, "Syncing to Cloud...");
    await sendToDiscordWebhookAsync(state.customerName, state.invoiceRef, totals);

    updateProcessingProgress(60, 100, "Listing items...");

    setTimeout(() => {
      updateProcessingProgress(80, 100, "Saving invoice image...");
      updateProcessingMessage("Saving invoice image...");

      finalizeOrderImageAsync().then((savedInfo) => {
        updateProcessingProgress(100, 100, "Order Placed!");
        updateProcessingMessage("Order Placed!", true);
        if (savedInfo) {
          showToast(`✓ Saved ${savedInfo.path}`, "success");
          if (savedInfo.location === "downloads" && savedInfo.folderConfigured) {
            showToast(
              "ℹ Folder access expired — re-approve it in Settings to save to Documents",
              "info",
            );
          }
        }
        showToast(`✓ Order placed! Collect ${formatPeso(totals.grandTotal)}`, "success");
        setStatus("Order Placed", "copied");

        setTimeout(() => {
          hideProcessing();
          hideProcessingProgress();
          clearAllInvoiceData();
          state.invoiceRef = generateRef();
          state.invoiceDate = formatDate(new Date());
          state.customerName = "";
          state._isPlacing = false;
          updateInvoicePreview();
          setStatus("Ready");
          focusPrimaryAction();
        }, 1500);
      }).catch(() => {
        state._isPlacing = false;
        hideProcessing();
        hideProcessingProgress();
        setStatus("Ready");
        showToast("Failed to capture invoice", "error");
      });
    }, 800);
    } catch (err) {
      console.error("Order placement failed", err);
      state._isPlacing = false;
      hideProcessing();
      hideProcessingProgress();
      setStatus("Ready");
      showToast("Failed to place order", "error");
    }
  }

  // Auto-focus the name input, bind Enter key, and populate autocomplete
  setTimeout(async () => {
    const input = el("customer-name-input");
    if (input) {
      input.focus();
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          executeOrderPlacement();
        }
      });
      const names = await readDb(STORAGE_KEYS.customerNames, []);
      const datalist = el("customer-names-list");
      if (datalist && names.length > 0) {
        datalist.innerHTML = names.map(n => `<option value="${n}">`).join("");
      }
    }
  }, 100);
}

async function sendToDiscordWebhookAsync(customerName, ref, totals) {
  if (!state.settings.discordWebhookUrl) return;

  const itemsDescription = state.fileItems.map(i => {
    const paper = i.paperSize.toUpperCase();
    const mode = (COLOR_MODE_LONG_LABELS[i.colorMode] || "B&W").toUpperCase();
    return `- **${i.fileName}** (${paper}, ${mode}): ${i.pages}pg x ${i.copies}qty = ${formatPeso(i.unitPrice * i.pages * i.copies)}`;
  }).join("\n");

  const embed = {
    title: `📦 New Order Placed — ${ref}`,
    color: 0x00ff00,
    fields: [
      { name: "👤 Customer", value: customerName, inline: true },
      { name: "💰 Grand Total", value: `**${formatPeso(totals.grandTotal)}**`, inline: true },
      { name: "📄 Total Pages", value: `${computeTotalPrintedPages()}`, inline: true },
      { name: "📝 Items", value: itemsDescription || "No items" },
    ],
    timestamp: new Date().toISOString(),
    footer: { text: "PrintBill System" }
  };

  if (totals.activeTier) {
    embed.fields.push({ 
      name: "🏷️ Discount", 
      value: `${totals.activeTier.discountPct}% off (Saved ${formatPeso(totals.discountAmt)})`,
      inline: false 
    });
  }

  try {
    await fetch(state.settings.discordWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] })
    });
  } catch (e) {
    console.error("Discord webhook failed", e);
  }
}
