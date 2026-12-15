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

  const PERIOD_BY_HISSA_KEY = {
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|281|24": [
      { value: "1-78943", text: "2001-06-06 00:00:00 To Till Date (2025-2026)" },
      { value: "11-179963", text: "2001-06-06 00:00:00 To Till Date (2015-2016)" },
      { value: "12-4942", text: "2001-06-06 00:00:00 To Till Date (2015-2016)" },
      { value: "13-10001", text: "1998-04-01 00:00:00 To 2001-06-05 00:00:00 (2000-2001)" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|796|22": [
      { value: "21-100", text: "2002-01-01 00:00:00 To Till Date (2024-2025)" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|800|22": [
      { value: "22-200", text: "2005-05-10 00:00:00 To 2018-03-31 00:00:00 (2017-2018)" }
    ],
    // Intentional unavailable Period case for Hissa 44
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|822|44": [],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|101|*|*|101|1": [
      { value: "31-100", text: "2010-01-01 00:00:00 To Till Date (2025-2026)" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|45|*|*|201|1": [
      { value: "41-100", text: "2012-04-01 00:00:00 To 2020-03-31 00:00:00 (2019-2020)" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|1|*|301|1": [
      { value: "51-100", text: "2008-01-01 00:00:00 To Till Date (2025-2026)" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|1|*|302|1": [
      { value: "52-200", text: "2004-01-01 00:00:00 To 2007-12-31 00:00:00 (2007-2008)" }
    ],
    "BAGALKOTE|1|BADAMI|1|BADAMI HOBLI|1|BADAMI HOBLI VILLAGE|12|*|*|601|1": [
      { value: "61-100", text: "2015-01-01 00:00:00 To Till Date (2025-2026)" }
    ]
  };

  // Listed in descending order (newest first) matching the live Bhoomi portal.
  const YEAR_BY_PERIOD_KEY = {
    // Non-consecutive years (missing 2023-2024)
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|281|24|1-78943|2001-06-06 00:00:00 To Till Date (2025-2026)": [
      { value: "126", text: "2025-2026" },
      { value: "125", text: "2024-2025" },
      { value: "123", text: "2022-2023" },
      { value: "102", text: "2001-2002" },
      { value: "101", text: "2000-2001" }
    ],
    // Duplicate Period label #1 (value 11-179963)
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|281|24|11-179963|2001-06-06 00:00:00 To Till Date (2015-2016)": [
      { value: "116", text: "2015-2016" },
      { value: "114", text: "2013-2014" },
      { value: "111", text: "2010-2011" }
    ],
    // Duplicate Period label #2 (value 12-4942) - single-year period
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|281|24|12-4942|2001-06-06 00:00:00 To Till Date (2015-2016)": [
      { value: "116", text: "2015-2016" }
    ],
    // Intentional unavailable Year records
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|281|24|13-10001|1998-04-01 00:00:00 To 2001-06-05 00:00:00 (2000-2001)": [],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|796|22|21-100|2002-01-01 00:00:00 To Till Date (2024-2025)": [
      { value: "125", text: "2024-2025" },
      { value: "124", text: "2023-2024" },
      { value: "123", text: "2022-2023" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|232|*|*|800|22|22-200|2005-05-10 00:00:00 To 2018-03-31 00:00:00 (2017-2018)": [
      { value: "118", text: "2017-2018" },
      { value: "117", text: "2016-2017" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|101|*|*|101|1|31-100|2010-01-01 00:00:00 To Till Date (2025-2026)": [
      { value: "126", text: "2025-2026" }
    ],
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE|1|HATURU|45|*|*|201|1|41-100|2012-04-01 00:00:00 To 2020-03-31 00:00:00 (2019-2020)": [
      { value: "120", text: "2019-2020" },
      { value: "119", text: "2018-2019" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|1|*|301|1|51-100|2008-01-01 00:00:00 To Till Date (2025-2026)": [
      { value: "126", text: "2025-2026" },
      { value: "121", text: "2020-2021" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI|11|ABBANAKUPPE|10|1|*|302|1|52-200|2004-01-01 00:00:00 To 2007-12-31 00:00:00 (2007-2008)": [
      { value: "108", text: "2007-2008" },
      { value: "107", text: "2006-2007" }
    ],
    "BAGALKOTE|1|BADAMI|1|BADAMI HOBLI|1|BADAMI HOBLI VILLAGE|12|*|*|601|1|61-100|2015-01-01 00:00:00 To Till Date (2025-2026)": [
      { value: "126", text: "2025-2026" },
      { value: "125", text: "2024-2025" }
    ]
  };

  let pendingTimer = null;
  let transientAttemptCounts = {};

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

  function setFetchButtonEnabled(enabled) {
    const fetchBtn = document.getElementById("ctl00_MainContent_btnOFetchDetails");
    if (fetchBtn) {
      fetchBtn.disabled = !enabled;
    }
  }

  function resetYearDropdown() {
    renderSelect(
      "year-container",
      "ctl00_MainContent_ddlOYear",
      "ctl00$MainContent$ddlOYear",
      "Select Year",
      [],
      "ctl00$MainContent$ddlOYear"
    );
    setFetchButtonEnabled(false);
  }

  function resetPeriodDropdown() {
    renderSelect(
      "period-container",
      "ctl00_MainContent_ddlOPeriod",
      "ctl00$MainContent$ddlOPeriod",
      "Select Period",
      [],
      "ctl00$MainContent$ddlOPeriod"
    );
    resetYearDropdown();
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
    resetPeriodDropdown();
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
        resetPeriodDropdown();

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
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOHissaNo") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
      const hobli = getSelectedMeta("ctl00_MainContent_ddlOHobli");
      const village = getSelectedMeta("ctl00_MainContent_ddlOVillage");
      const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
      const surveyNo = surveyEl ? String(surveyEl.value).trim() : "";
      const surnoc = getSelectedMeta("ctl00_MainContent_ddlOSurnocNo");
      const hissa = getSelectedMeta("ctl00_MainContent_ddlOHissaNo");

      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Period options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const key =
          dist && taluk && hobli && village && surveyNo && surnoc && hissa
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
                surnoc.text,
                hissa.value,
                hissa.text
              ].join("|")
            : "";

        const periods = PERIOD_BY_HISSA_KEY[key] || [];
        renderSelect(
          "period-container",
          "ctl00_MainContent_ddlOPeriod",
          "ctl00$MainContent$ddlOPeriod",
          "Select Period",
          periods,
          "ctl00$MainContent$ddlOPeriod"
        );
        resetYearDropdown();

        if (statusEl) {
          if (!hissa) {
            statusEl.textContent = "Mock XHR 200 OK: Reset Period dropdown.";
          } else if (periods.length > 0) {
            statusEl.textContent =
              "Mock XHR 200 OK: Loaded " + periods.length + " Period options.";
          } else {
            statusEl.textContent =
              "Mock XHR 200 OK: No Period records found for Hissa " + hissa.text + ".";
          }
        }
      }, 100);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOPeriod") {
      const dist = getSelectedMeta("ctl00_MainContent_ddlODist");
      const taluk = getSelectedMeta("ctl00_MainContent_ddlOTaluk");
      const hobli = getSelectedMeta("ctl00_MainContent_ddlOHobli");
      const village = getSelectedMeta("ctl00_MainContent_ddlOVillage");
      const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
      const surveyNo = surveyEl ? String(surveyEl.value).trim() : "";
      const surnoc = getSelectedMeta("ctl00_MainContent_ddlOSurnocNo");
      const hissa = getSelectedMeta("ctl00_MainContent_ddlOHissaNo");
      const period = getSelectedMeta("ctl00_MainContent_ddlOPeriod");

      if (statusEl) {
        statusEl.textContent = "Mock XHR: Loading Year options...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        const key =
          dist && taluk && hobli && village && surveyNo && surnoc && hissa && period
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
                surnoc.text,
                hissa.value,
                hissa.text,
                period.value,
                period.text
              ].join("|")
            : "";

        const years = YEAR_BY_PERIOD_KEY[key] || [];
        renderSelect(
          "year-container",
          "ctl00_MainContent_ddlOYear",
          "ctl00$MainContent$ddlOYear",
          "Select Year",
          years,
          "ctl00$MainContent$ddlOYear"
        );
        setFetchButtonEnabled(false);

        if (statusEl) {
          if (!period) {
            statusEl.textContent = "Mock XHR 200 OK: Reset Year dropdown.";
          } else if (years.length > 0) {
            statusEl.textContent =
              "Mock XHR 200 OK: Loaded " + years.length + " Year options.";
          } else {
            statusEl.textContent =
              "Mock XHR 200 OK: No Year records found for selected Period.";
          }
        }
      }, 100);
      return;
    }

    if (eventTarget === "ctl00$MainContent$ddlOYear") {
      const yearEl = document.getElementById("ctl00_MainContent_ddlOYear");
      const selectedIdx = yearEl ? yearEl.selectedIndex : 0;
      const selectedYear = getSelectedMeta("ctl00_MainContent_ddlOYear");
      const existingItems = yearEl
        ? Array.from(yearEl.options)
            .slice(1)
            .map((o) => ({ value: o.value, text: (o.textContent || "").trim() }))
        : [];

      if (statusEl) {
        statusEl.textContent = "Mock XHR: Selecting Year...";
      }

      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        // Simulate ASP.NET UpdatePanel replacing ddlOYear while preserving selection.
        renderSelect(
          "year-container",
          "ctl00_MainContent_ddlOYear",
          "ctl00$MainContent$ddlOYear",
          "Select Year",
          existingItems,
          "ctl00$MainContent$ddlOYear"
        );
        const refreshedYearEl = document.getElementById("ctl00_MainContent_ddlOYear");
        if (refreshedYearEl && selectedIdx > 0 && refreshedYearEl.options[selectedIdx]) {
          refreshedYearEl.selectedIndex = selectedIdx;
        }
        setFetchButtonEnabled(Boolean(selectedYear));

        if (statusEl) {
          statusEl.textContent = selectedYear
            ? "Mock XHR 200 OK: Year " + selectedYear.text + " selected. Ready to Fetch."
            : "Mock XHR 200 OK: Reset Fetch details.";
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

  function renderResultTable(rows) {
    const container = document.getElementById("result-container");
    const msgEl = document.getElementById("result-message");
    if (!container) {
      return;
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      const emptyTable = document.createElement("table");
      emptyTable.id = "ctl00_MainContent_grdOldOwnerDetails";
      emptyTable.style.display = "none";
      container.textContent = "";
      container.appendChild(emptyTable);
      return;
    }

    const table = document.createElement("table");
    table.id = "ctl00_MainContent_grdOldOwnerDetails";
    table.border = "1";
    table.cellPadding = "6";
    table.style.borderCollapse = "collapse";
    table.style.width = "100%";
    table.style.fontSize = "12px";

    const headerRow = document.createElement("tr");
    for (const heading of ["Sl No", "Sample Entry", "Fictional Khata", "Extent"]) {
      const th = document.createElement("th");
      th.textContent = heading;
      headerRow.appendChild(th);
    }
    table.appendChild(headerRow);

    for (const row of rows) {
      const tr = document.createElement("tr");
      for (const cell of row) {
        const td = document.createElement("td");
        td.textContent = cell;
        tr.appendChild(td);
      }
      table.appendChild(tr);
    }

    if (msgEl) {
      msgEl.textContent = "";
    }
    container.textContent = "";
    container.appendChild(table);
  }

  function handleFetchDetailsClick() {
    const statusEl = document.getElementById("mock-status");
    const msgEl = document.getElementById("result-message");
    const surveyEl = document.getElementById("ctl00_MainContent_txtOSurveyNo");
    const surveyNo = surveyEl ? String(surveyEl.value).trim() : "";
    const period = getSelectedMeta("ctl00_MainContent_ddlOPeriod");
    const year = getSelectedMeta("ctl00_MainContent_ddlOYear");

    if (!year) {
      return;
    }

    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    // Keep previous table visible while loading to test stale-table rejection.
    if (statusEl) {
      statusEl.textContent = "Mock XHR: Fetching records for Year " + year.text + "...";
    }

    const isTest232 = surveyNo === "232" && period && period.value === "1-78943";
    const delayMs = isTest232 && year.text === "2022-2023" ? 320 : 120;

    pendingTimer = setTimeout(() => {
      pendingTimer = null;

      // Simulated transient failure scenario (Survey 45 / 2018-2019 fails once, succeeds on retry)
      if (surveyNo === "45" && year.text === "2018-2019") {
        const tKey = surveyNo + "|" + year.text;
        transientAttemptCounts[tKey] = (transientAttemptCounts[tKey] || 0) + 1;
        if (transientAttemptCounts[tKey] === 1) {
          if (msgEl) {
            msgEl.textContent =
              "Request failed: Transient error for Year " + year.text + ". Please retry.";
          }
          if (statusEl) {
            statusEl.textContent =
              "Mock XHR 503 Error: Fetch failed (transient) for " + year.text + ".";
          }
          return;
        }
      }

      // Simulated permanent request failure scenario (Survey 101 / 2025-2026)
      if (surveyNo === "101" && year.text === "2025-2026") {
        if (msgEl) {
          msgEl.textContent =
            "Request failed: Unable to retrieve records for Year " + year.text + ".";
        }
        if (statusEl) {
          statusEl.textContent = "Mock XHR 500 Error: Fetch failed for " + year.text + ".";
        }
        return;
      }

      // Simulated confirmed no-record scenario (Survey 232 / 2024-2025)
      if (isTest232 && year.text === "2024-2025") {
        renderResultTable([]);
        if (msgEl) {
          msgEl.textContent = "No records found for Year " + year.text + ".";
        }
        if (statusEl) {
          statusEl.textContent = "Mock XHR 200 OK: No records found for " + year.text + ".";
        }
        return;
      }

      // Identical consecutive table contents for 2000-2001 and 2001-2002
      const sampleRows =
        isTest232 && (year.text === "2000-2001" || year.text === "2001-2002")
          ? [
              ["1", "Sample Owner A", "Khata 101", "1-00"],
              ["2", "Sample Owner B", "Khata 102", "0-20"]
            ]
          : [
              ["1", "Sample Entry (" + year.text + ")", "Khata " + surveyNo, "2-00"],
              ["2", "Sample Co-Holder", "Khata " + surveyNo, "0-15"]
            ];

      renderResultTable(sampleRows);
      if (statusEl) {
        statusEl.textContent =
          "Mock XHR 200 OK: Loaded " + sampleRows.length + " rows for Year " + year.text + ".";
      }
    }, delayMs);
  }

  const fetchBtn = document.getElementById("ctl00_MainContent_btnOFetchDetails");
  if (fetchBtn) {
    fetchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      handleFetchDetailsClick();
    });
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
