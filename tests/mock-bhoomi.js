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
      { value: "21", text: "BIDADI" }
    ]
  };

  const VILLAGES_BY_HOBLI_KEY = {
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE": [
      { value: "12", text: "ARUVATTOKLU" },
      { value: "8", text: "ATTURU" },
      { value: "1", text: "HATURU" },
      { value: "7", text: "KAIKERI" },
      { value: "4", text: "KANURU" }
    ],
    "KODAGU|4|PONNAMPETE|6|BALELE": [
      { value: "1", text: "BALELE" },
      { value: "2", text: "DEVANURU" }
    ],
    "RAMANAGARA|99|RAMANAGARA|20|BIDADI": [
      { value: "1", text: "BIDADI KASABA" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI": [
      { value: "10", text: "ABBANAKUPPE" },
      { value: "11", text: "ABBANAKUPPE" }
    ]
  };

  const SURNOC_BY_SURVEY_KEY = {
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232": [
      { value: "*", text: "*" },
      { value: "*.", text: "*." }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|101": [
      { value: "*", text: "*" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|45": [
      { value: "*", text: "*" },
      { value: "A", text: "A" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10": [
      { value: "1", text: "*" },
      { value: "2", text: "*" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|25": [
      { value: "*", text: "*" }
    ],
    "BAGALKOTE|1|BADAMI|1|BADAMI HOBLI|1|BADAMI HOBLI VILLAGE|12": [
      { value: "*", text: "*" }
    ]
  };

  const HISSA_BY_SURNOC_KEY = {
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*": [
      { value: "281", text: "24" },
      { value: "796", text: "22" },
      { value: "800", text: "22" },
      { value: "430", text: "40" },
      { value: "3100", text: "40" },
      { value: "822", text: "44" }
    ],
    // Intentional unavailable Hissa case for Surnoc "*."
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*.|*.": [],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|101|*|*": [
      { value: "101", text: "1" },
      { value: "102", text: "2" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|45|*|*": [
      { value: "201", text: "1" },
      { value: "202", text: "2" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|45|A|A": [
      { value: "203", text: "3A" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|1|*": [
      { value: "301", text: "1" },
      { value: "302", text: "1" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|2|*": [
      { value: "401", text: "5" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|25|*|*": [
      { value: "501", text: "1" }
    ],
    "BAGALKOTE|1|BADAMI|1|BADAMI HOBLI|1|BADAMI HOBLI VILLAGE|12|*|*": [
      { value: "601", text: "1" },
      { value: "602", text: "2" }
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

  function resetHissaDropdown() {
    renderSelect(
      "hissa-container",
      "ctl00_MainContent_ddlOHissaNo",
      "ctl00$MainContent$ddlOHissaNo",
      "Select Hissa",
      [],
      "ctl00$MainContent$ddlOHissaNo"
    );
  }

  function resetSurnocDropdown() {
    renderSelect(
      "surnoc-container",
      "ctl00_MainContent_ddlOSurnocNo",
      "ctl00$MainContent$ddlOSurnocNo",
      "Select Surnoc",
      [],
      "ctl00$MainContent$ddlOSurnocNo"
    );
    resetHissaDropdown();
  }

  function resetSurveyInput() {
    const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
    if (surveyEl) {
      surveyEl.value = "";
      surveyEl.disabled = true;
    }
    resetSurnocDropdown();
  }

  function resetVillageDropdown() {
    renderSelect(
      "village-container",
      "ctl00_MainContent_ddlOVillage",
      "ctl00$MainContent$ddlOVillage",
      "Select Village",
      [],
      "ctl00$MainContent$ddlOVillage"
    );
    resetSurveyInput();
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
        renderSelect(
          "hobli-container",
          "ctl00_MainContent_ddlOHobli",
          "ctl00$MainContent$ddlOHobli",
          "Select Hobli",
          [],
          "ctl00$MainContent$ddlOHobli"
        );
        resetVillageDropdown();
        if (statusEl) {
          statusEl.textContent = dist
            ? "Mock XHR 200 OK: Loaded " + taluks.length + " Taluks for " + dist.text + "."
            : "Mock XHR 200 OK: Reset Taluk dropdown.";
        }
      }, 100);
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
        resetVillageDropdown();
        if (statusEl) {
          statusEl.textContent = taluk
            ? "Mock XHR 200 OK: Loaded " + hoblis.length + " Hoblis for " + taluk.text + "."
            : "Mock XHR 200 OK: Reset Hobli dropdown.";
        }
      }, 100);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOHobli") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
      const hobli = getSelectedMeta("ctl00_MainContent_ddlOHobli");
      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Village options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const key =
          dist && taluk && hobli
            ? dist.text +
              "|" +
              taluk.value +
              "|" +
              taluk.text +
              "|" +
              hobli.value +
              "|" +
              hobli.text
            : "";
        const defaultVillages =
          hobli && !VILLAGES_BY_HOBLI_KEY[key]
            ? [{ value: "1", text: hobli.text + " VILLAGE" }]
            : [];
        const villages = hobli ? VILLAGES_BY_HOBLI_KEY[key] || defaultVillages : [];

        renderSelect(
          "village-container",
          "ctl00_MainContent_ddlOVillage",
          "ctl00$MainContent$ddlOVillage",
          "Select Village",
          villages,
          "ctl00$MainContent$ddlOVillage"
        );
        resetSurveyInput();
        if (statusEl) {
          statusEl.textContent = hobli
            ? "Mock XHR 200 OK: Loaded " + villages.length + " Villages for " + hobli.text + "."
            : "Mock XHR 200 OK: Reset Village dropdown.";
        }
      }, 100);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOVillage") {
      const village = getSelectedMeta("ctl00_MainContent_ddlOVillage");
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
        if (surveyEl) {
          surveyEl.disabled = !village;
          if (!village) {
            surveyEl.value = "";
          }
        }
        resetSurnocDropdown();
        if (statusEl) {
          statusEl.textContent = village
            ? "Mock XHR 200 OK: Selected Village " + village.text + ". Enter Survey Number."
            : "Mock XHR 200 OK: Reset Survey Number.";
        }
      }, 60);
      return;
    }

    if (eventTarget === "ctl00$MainContent$txtOSurveyNo") {
      const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
      const val = surveyEl ? String(surveyEl.value).trim() : "";
      if (statusEl) {
        statusEl.textContent = "Mock XHR: Validating Survey Number " + val + "...";
      }
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        resetSurnocDropdown();
        if (statusEl) {
          statusEl.textContent = val
            ? "Mock XHR 200 OK: Survey Number " + val + " ready for Go."
            : "Mock XHR 200 OK: Survey Number cleared.";
        }
      }, 50);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOSurnocNo") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
      const hobli = getSelectedMeta("ctl00_MainContent_ddlOHobli");
      const village = getSelectedMeta("ctl00_MainContent_ddlOVillage");
      const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
      const surveyNo = surveyEl ? String(surveyEl.value).trim() : "";
      const surnoc = getSelectedMeta("ctl00_MainContent_ddlOSurnocNo");

      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Hissa options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const key =
          dist && taluk && hobli && village && surveyNo && surnoc
            ? [
                dist.text,
                taluk.value,
                taluk.text,
                hobli.value,
                hobli.text,
                village.value,
                village.text,
                surveyNo,
                surnoc.value,
                surnoc.text
              ].join("|")
            : "";

        const hissas = HISSA_BY_SURNOC_KEY[key] || [];
        renderSelect(
          "hissa-container",
          "ctl00_MainContent_ddlOHissaNo",
          "ctl00$MainContent$ddlOHissaNo",
          "Select Hissa",
          hissas,
          "ctl00$MainContent$ddlOHissaNo"
        );

        if (statusEl) {
          if (!surnoc) {
            statusEl.textContent = "Mock XHR 200 OK: Reset Hissa dropdown.";
          } else if (hissas.length > 0) {
            statusEl.textContent =
              "Mock XHR 200 OK: Loaded " + hissas.length + " Hissa options.";
          } else {
            statusEl.textContent =
              "Mock XHR 200 OK: No Hissa records found for Surnoc " + surnoc.text + ".";
          }
        }
      }, 100);
    }
  };

  function handleGoClick() {
    const statusEl = document.getElementById("mock-status");
    const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
    const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
    const hobli = getSelectedMeta("ctl00_MainContent_ddlOHobli");
    const village = getSelectedMeta("ctl00_MainContent_ddlOVillage");
    const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
    const surveyNo = surveyEl ? String(surveyEl.value).trim() : "";

    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    if (statusEl) {
      statusEl.textContent = "Mock XHR: Running Go for Survey No " + surveyNo + "...";
    }

    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      const key =
        dist && taluk && hobli && village && surveyNo
          ? [
              dist.text,
              taluk.value,
              taluk.text,
              hobli.value,
              hobli.text,
              village.value,
              village.text,
              surveyNo
            ].join("|")
          : "";

      const surnocs = SURNOC_BY_SURVEY_KEY[key] || [];
      renderSelect(
        "surnoc-container",
        "ctl00_MainContent_ddlOSurnocNo",
        "ctl00$MainContent$ddlOSurnocNo",
        "Select Surnoc",
        surnocs,
        "ctl00$MainContent$ddlOSurnocNo"
      );
      resetHissaDropdown();

      if (statusEl) {
        statusEl.textContent =
          surnocs.length > 0
            ? "Mock XHR 200 OK: Loaded " + surnocs.length + " Surnoc options."
            : "Mock XHR 200 OK: No Surnoc records found for Survey No " + surveyNo + ".";
      }
    }, 100);
  }

  const goBtn = document.getElementById("ctl00_MainContent_btnOGO");
  if (goBtn) {
    goBtn.addEventListener("click", (e) => {
      e.preventDefault();
      handleGoClick();
    });
  }

  const form = document.getElementById("aspnetForm");
  if (form) {
    form.addEventListener("submit", (e) => e.preventDefault());
  }
})();
