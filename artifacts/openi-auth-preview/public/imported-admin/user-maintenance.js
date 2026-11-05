(() => {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  window.openAdminUserMaintenance = async ({api,onComplete}) => {
    if(document.querySelector("[data-user-purge-dialog]"))return;
    const dialog=document.createElement("dialog");dialog.className="admin-purge-dialog";dialog.dataset.userPurgeDialog="1";
    dialog.style.cssText="width:min(94vw,560px);max-height:90dvh;overflow:auto;border:2px solid #b5473b;border-radius:20px;padding:24px;background:#fff;color:#16271e";
    dialog.innerHTML='<h2>Suppression définitive</h2><p role="status">Calcul des utilisateurs et de leur activité…</p><button type="button" data-purge-close>Fermer</button>';
    document.body.appendChild(dialog);dialog.showModal();
    let mutating=false, preview, requestId=crypto.randomUUID();
    const close=()=>{if(mutating)return;dialog.close();dialog.remove();};
    dialog.addEventListener("cancel",event=>{event.preventDefault();close();});
    dialog.addEventListener("click",event=>{if(event.target.closest("[data-purge-close]"))close();});
    try {
      preview=await api("/api/admin/users-purge-preview");
      if(!dialog.isConnected)return;
      const cutoff=new Date(preview.cutoff).toLocaleString("fr-FR");
      dialog.innerHTML=`<h2>Supprimer tous les utilisateurs et leur activité</h2>
        <p><strong>${escape(preview.count)} comptes</strong> créés avant le ${escape(cutoff)}.</p>
        <p>Seront aussi effacés : ${escape(preview.depositCount)} dépôts, ${escape(preview.withdrawalCount)} retraits,
        ${escape(preview.purchaseCount)} achats, ${escape(preview.vipCount)} VIP attribués et ${Number(preview.balanceTotal||0).toLocaleString("fr-FR")} FCFA de soldes cumulés.</p>
        <p>${escape(preview.manualDepositCount)} déclarations de dépôt et ${escape(preview.paymentCount)} demandes de paiement seront également supprimées, dont ${escape(preview.pendingWithdrawals)} retraits et ${escape(preview.pendingDeposits)} dépôts manuels en attente.</p>
        <p><strong>Cette opération est définitive. Les soldes et historiques seront perdus. Les demandes en attente disparaîtront, sans annuler ni rembourser les paiements auprès des opérateurs.</strong> Faites une sauvegarde et terminez les opérations en cours avant de continuer.</p>
        <p>Produits, canaux de paiement, réglages et journal de sécurité administrateur conservés. Les codes cadeaux déjà utilisés seront désactivés pour empêcher la remise à disposition de leur quota. Les comptes créés après cet aperçu sont conservés.</p>
        <form data-purge-form><label>Mot de passe administrateur<input type="password" name="password" autocomplete="current-password" required></label>
        <label>Saisissez SUPPRIMER TOUS LES UTILISATEURS<input name="confirmation" autocomplete="off" required pattern="SUPPRIMER TOUS LES UTILISATEURS"></label>
        <label><input type="checkbox" name="acknowledgeLoss" required> Je comprends que les comptes, soldes et opérations en attente seront supprimés définitivement.</label>
        <p data-purge-error role="alert"></p><div class="admin-history-pages"><button type="button" data-purge-close>Annuler</button>
        <button type="submit" class="admin-primary-button" ${Number(preview.count)===0?"disabled":""}>Supprimer définitivement</button></div></form>`;
      dialog.querySelector("form").addEventListener("submit",async event=>{
        event.preventDefault();if(mutating||!event.target.reportValidity())return;
        const form=event.target, password=form.elements.password.value,confirmation=form.elements.confirmation.value;
        form.elements.password.value="";mutating=true;
        dialog.querySelectorAll("button,input").forEach(control=>control.disabled=true);
        const error=dialog.querySelector("[data-purge-error]");error.textContent="Suppression en cours…";
        try {
          const result=await api("/api/admin/users-purge",{method:"POST",body:JSON.stringify({password,confirmation,acknowledgeLoss:form.elements.acknowledgeLoss.checked,confirmationToken:preview.confirmationToken,requestId})});
          mutating=false;close();await onComplete(result);
        } catch(reason) {
          error.textContent=`${reason.message} En cas de coupure réseau, le résultat peut être incertain. Une nouvelle tentative dans cette fenêtre conserve le même identifiant et ne répète pas une suppression déjà enregistrée.`;
          mutating=false;dialog.querySelectorAll("button,input").forEach(control=>control.disabled=false);form.elements.password.focus();
        }
      });
      dialog.querySelector('input[type="password"]').focus();
    } catch(reason){if(dialog.isConnected)dialog.querySelector('[role="status"]').textContent=reason.message;}
  };
})();