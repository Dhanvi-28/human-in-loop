(function () {
  "use strict";

  // Keyed by District option index to preserve distinct districts even when
  // two districts share the same value (e.g. BENGALURU SOUTH & RAMANAGARA = "29").
  const TALUKS_BY_DISTRICT_LABEL = {
    BAGALKOTE: [
      { value: "1", text: "BADAMI" },
      { value: "2", text: "BAGALKOTE" },
      { value: "3", text: "BILAGI" }
    ],
    "BENGALURU SOUTH": [
      { value: "1", text: "ANEKAL" },
      { value: "2", text: "BENGALURU SOUTH" }
    ],
    KODAGU: [
      { value: "5", text: "KUSHALANAGARA" },
      { value: "1", text: "MADIKERI" },
      { value: "4", text: "PONNAMPETE" },
      { value: "2", text: "SOMAWARPET" },
      { value: "3", text: "VIRAJPET" }
    ],
    RAMANAGARA: [
      { value: "1", text: "CHANNAPATNA" },
      { value: "2", text: "KANAKAPURA" },
      { value: "3", text: "MAGADI" },
      { value: "4", text: "RAMANAGARA" },
      // Intentional duplicate label with distinct value for testing
      { value: "99", text: "RAMANAGARA" }
    ]
  };

  let pendingTimer = null;

  function renderTalukSelect(taluks) {
    const container = document.getElementById("taluk-container");
    if (!container) {
      return;
    }

    // Replace the <select> DOM node to simulate ASP.NET UpdatePanel partial postback.
    const select = document.createElement("select");
    select.id = "ctl00_MainContent_ddlOTaluk";
    select.name = "ctl00$MainContent$ddlOTaluk";
    select.className = "form-control";
    select.setAttribute(
      "onchange",
      "javascript:setTimeout('__doPostBack(\\'ctl00$MainContent$ddlOTaluk\\',\\'\\')', 0)"
    );

    const placeholder = document.createElement("option");
    placeholder.value = "0";
    placeholder.textContent = "Select Taluk";
    select.appendChild(placeholder);

    if (Array.isArray(taluks) && taluks.length > 0) {
      for (const item of taluks) {
        const opt = document.createElement("option");
        opt.value = item.value;
        opt.textContent = item.text;
        select.appendChild(opt);
      }
      select.disabled = false;
    } else {
      select.disabled = true;
    }

    container.textContent = "";
    container.appendChild(select);
  }

  window.__doPostBack = function (eventTarget) {
    const statusEl = document.getElementById("mock-status");
    if (eventTarget !== "ctl00$MainContent$ddlODist") {
      return;
    }

    const distSelect = document.getElementById("ctl00_MainContent_ddlODist");
    const selectedOpt =
      distSelect && distSelect.selectedIndex > 0
        ? distSelect.options[distSelect.selectedIndex]
        : null;

    if (pendingTimer) {
      clearTimeout(pendingTimer);
    }

    if (statusEl) {
      statusEl.textContent = "Mock XHR: Loading Taluk options...";
    }

    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      const label = selectedOpt ? selectedOpt.textContent.trim() : "";
      const taluks = TALUKS_BY_DISTRICT_LABEL[label] || [];
      renderTalukSelect(taluks);
      if (statusEl) {
        statusEl.textContent = selectedOpt
          ? "Mock XHR 200 OK: Loaded " + taluks.length + " Taluks for " + label + "."
          : "Mock XHR 200 OK: Reset Taluk dropdown.";
      }
    }, 120);
  };

  const form = document.getElementById("aspnetForm");
  if (form) {
    form.addEventListener("submit", (e) => e.preventDefault());
  }
})();
