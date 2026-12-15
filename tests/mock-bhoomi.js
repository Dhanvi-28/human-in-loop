(function () {
  "use strict";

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
      { value: "99", text: "RAMANAGARA" }
    ]
  };

  // Keyed by "DISTRICT|TALUK_VALUE|TALUK_TEXT" to distinguish duplicate Taluk labels.
  const HOBLIS_BY_TALUK_KEY = {
    "KODAGU|4|PONNAMPETE": [
      { value: "6", text: "BALELE" },
      { value: "2", text: "HUDIKERI" },
      { value: "5", text: "PONNAMPETE" },
      { value: "4", text: "SHREEMANGALA" }
    ],
    "KODAGU|1|MADIKERI": [
      { value: "1", text: "BHAGAMANDALA" },
      { value: "2", text: "MADIKERI" },
      { value: "3", text: "NAPOKLU" }
    ],
    "RAMANAGARA|4|RAMANAGARA": [
      { value: "10", text: "KASABA" },
      { value: "11", text: "KOOTAGAL" }
    ],
    "RAMANAGARA|99|RAMANAGARA": [
      { value: "20", text: "BIDADI" },
      // Intentional duplicate label with distinct value for testing
      { value: "21", text: "BIDADI" }
    ]
  };

  let pendingTimer = null;

  function renderSelect(containerId, selectId, selectName, placeholderText, items, nextTarget) {
    const container = document.getElementById(containerId);
    if (!container) {
      return;
    }

    const select = document.createElement("select");
    select.id = selectId;
    select.name = selectName;
    select.className = "form-control";
    select.setAttribute(
      "onchange",
      "javascript:setTimeout('__doPostBack(\\'" + nextTarget + "\\',\\'\\')', 0)"
    );

    const placeholder = document.createElement("option");
    placeholder.value = Array.isArray(items) && items.length > 0 ? "0" : placeholderText;
    placeholder.textContent = placeholderText;
    select.appendChild(placeholder);

    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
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

  function getSelectedMeta(selectId) {
    const el = document.getElementById(selectId);
    if (!el || el.selectedIndex <= 0) {
      return null;
    }
    const opt = el.options[el.selectedIndex];
    return {
      value: opt.value,
      text: (opt.textContent || "").trim()
    };
  }

  window.__doPostBack = function (eventTarget) {
    const statusEl = document.getElementById("mock-status");

    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    if (eventTarget === "ctl00$MainContent$ddlODist") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Taluk options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const taluks = dist ? TALUKS_BY_DISTRICT_LABEL[dist.text] || [] : [];
        renderSelect(
          "taluk-container",
          "ctl00_MainContent_ddlOTaluk",
          "ctl00$MainContent$ddlOTaluk",
          "Select Taluk",
          taluks,
          "ctl00$MainContent$ddlOTaluk"
        );
        // Reset downstream Hobli whenever District changes.
        renderSelect(
          "hobli-container",
          "ctl00_MainContent_ddlOHobli",
          "ctl00$MainContent$ddlOHobli",
          "Select Hobli",
          [],
          "ctl00$MainContent$ddlOHobli"
        );
        if (statusEl) {
          statusEl.textContent = dist
            ? "Mock XHR 200 OK: Loaded " + taluks.length + " Taluks for " + dist.text + "."
            : "Mock XHR 200 OK: Reset Taluk dropdown.";
        }
      }, 120);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOTaluk") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Hobli options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const key = dist && taluk ? dist.text + "|" + taluk.value + "|" + taluk.text : "";
        const defaultHoblis =
          taluk && !HOBLIS_BY_TALUK_KEY[key]
            ? [{ value: "1", text: taluk.text + " HOBLI" }]
            : [];
        const hoblis = taluk ? HOBLIS_BY_TALUK_KEY[key] || defaultHoblis : [];

        renderSelect(
          "hobli-container",
          "ctl00_MainContent_ddlOHobli",
          "ctl00$MainContent$ddlOHobli",
          "Select Hobli",
          hoblis,
          "ctl00$MainContent$ddlOHobli"
        );
        if (statusEl) {
          statusEl.textContent = taluk
            ? "Mock XHR 200 OK: Loaded " + hoblis.length + " Hoblis for " + taluk.text + "."
            : "Mock XHR 200 OK: Reset Hobli dropdown.";
        }
      }, 120);
    }
  };

  const form = document.getElementById("aspnetForm");
  if (form) {
    form.addEventListener("submit", (e) => e.preventDefault());
  }
})();
