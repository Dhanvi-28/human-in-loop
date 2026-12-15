/**
 * Centralized, verified DOM selector configuration for Karnataka Bhoomi Service2.
 * All selectors are sourced strictly from WEBSITE_INSPECTION.md and captured JSONs.
 */
(function (global) {
  "use strict";

  const BHOOMI_CONFIG = Object.freeze({
    PORTAL_URL_PREFIX: "https://landrecords.karnataka.gov.in/Service2/",

    TABS: Object.freeze({
      currentYear: "#ctl00_MainContent_Tab2",
      oldYear: "#ctl00_MainContent_Tab3"
    }),

    LANGUAGE: Object.freeze({
      kannada: "#ctl00_btnKannada",
      english: "#ctl00_btnEnglish"
    }),

    OLD_YEAR: Object.freeze({
      district: "#ctl00_MainContent_ddlODist",
      taluk: "#ctl00_MainContent_ddlOTaluk",
      hobli: "#ctl00_MainContent_ddlOHobli",
      village: "#ctl00_MainContent_ddlOVillage",
      surveyNo: "#ctl00_MainContent_txtOSurveyNo",
      goButton: "#ctl00_MainContent_btnOGO",
      surnoc: "#ctl00_MainContent_ddlOSurnocNo",
      hissa: "#ctl00_MainContent_ddlOHissaNo",
      period: "#ctl00_MainContent_ddlOPeriod",
      year: "#ctl00_MainContent_ddlOYear",
      fetchButton: "#ctl00_MainContent_btnOFetchDetails",
      resultTable: "#ctl00_MainContent_grdOldOwnerDetails"
    })
  });

  global.BHOOMI_CONFIG = BHOOMI_CONFIG;
})(typeof globalThis !== "undefined" ? globalThis : self);
