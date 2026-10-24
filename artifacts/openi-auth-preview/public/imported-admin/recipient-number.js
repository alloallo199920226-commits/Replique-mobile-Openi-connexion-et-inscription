(function (root) {
  "use strict";
  // Presentation only: never change the stored wallet or a payout request.
  root.OpeniRecipientNumber = function (value) {
    const phone = String(value ?? "").trim();
    const international = phone.match(/^(?:\+|00)(229|228|225|226|227|237)([\d\s().-]+)$/);
    return international ? international[2].replace(/[\s().-]/g, "") : phone;
  };
})(globalThis);
