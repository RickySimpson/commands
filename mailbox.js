export default function mountMailbox() {
      'use strict';
      const tool = document.getElementById('mailboxTool');
      const $ = id => tool.querySelector('#' + id);
      const mailboxInput = $('mailbox');
      const delegateInput = $('delegate');
      const connectCode = `# If the module is missing, install it once in this PowerShell session:\n# Install-Module -Name ExchangeOnlineManagement -Scope CurrentUser\nImport-Module ExchangeOnlineManagement -ErrorAction Stop\nConnect-ExchangeOnline -ErrorAction Stop`;
      $('connect-code').textContent = connectCode;
      let changeCode = '';
      let statusTimer;

      function validEmail(value) {
        if (value.length > 254 || !/^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)) return false;
        const [local, domain] = value.split('@');
        return local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') && domain.length <= 253 && domain.split('.').every(label => label.length <= 63 && /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label));
      }
      function psQuote(value) { return "'" + value.replaceAll("'", "''") + "'"; }
      function showError(input, hintId, message) {
        const hint = $(hintId);
        input.setAttribute('aria-invalid', String(!!message));
        hint.textContent = message;
        hint.hidden = !message;
      }
      function buildChange(mailbox, delegate, auto) {
        const autoLiteral = auto ? '$true' : '$false';
        return `# Run after connecting to Exchange Online. Review the targets and confirm at the prompt.
& {
    $mailbox = ${psQuote(mailbox)}
    $delegate = ${psQuote(delegate)}
    $autoMapping = ${autoLiteral}

    try {
        $target = Get-EXOMailbox -Identity $mailbox -ErrorAction Stop
        if ($null -eq $target -or $target.RecipientTypeDetails -ne 'SharedMailbox') {
            throw 'The target did not resolve to one shared mailbox.'
        }
        $principal = Get-EXORecipient -Identity $delegate -ErrorAction Stop
        if ($null -eq $principal -or $principal.RecipientTypeDetails -notin @('UserMailbox', 'MailUser')) {
            throw 'The delegate must resolve to an individual mailbox user or mail user.'
        }
        $mailboxId = $target.PrimarySmtpAddress.ToString()
        $entries = @(Get-MailboxPermission -Identity $mailboxId -User $delegate -ErrorAction Stop)
        $directDeny = @($entries | Where-Object {
            -not $_.IsInherited -and $_.Deny -and $_.AccessRights -contains 'FullAccess'
        })
        if ($directDeny.Count -gt 0) { throw 'A direct FullAccess deny exists; review it manually.' }
        $existing = @($entries | Where-Object {
            -not $_.IsInherited -and -not $_.Deny -and $_.AccessRights -contains 'FullAccess'
        })
        $sendAsEntries = @(Get-RecipientPermission -Identity $mailboxId -Trustee $delegate -ErrorAction Stop)
        $sendAsDeny = @($sendAsEntries | Where-Object {
            $_.AccessRights -contains 'SendAs' -and $_.AccessControlType -eq 'Deny'
        })
        if ($sendAsDeny.Count -gt 0) { throw 'A Send As deny exists; review it manually.' }
        $sendAs = @($sendAsEntries | Where-Object {
            $_.AccessRights -contains 'SendAs' -and $_.AccessControlType -eq 'Allow'
        })
    } catch {
        Write-Error "Preflight failed; no changes made: $($_.Exception.Message)"
        return
    }

    $autoMappingLabel = if ($autoMapping) { 'On' } else { 'Off' }
    $fullAccessAction = if ($existing.Count -gt 0) { 'Reapply existing grant' } else { 'Grant access' }
    $sendAsAction = if ($sendAs.Count -gt 0) { 'Keep existing grant' } else { 'Grant access' }
    Write-Host 'Planned mailbox changes'
    Write-Host "  Mailbox:       $mailboxId"
    Write-Host "  Delegate:      $($principal.PrimarySmtpAddress)"
    Write-Host "  Full Access:   $fullAccessAction"
    Write-Host "  Send As:       $sendAsAction"
    Write-Host "  Automapping:   $autoMappingLabel"
    if ($existing.Count -gt 0) {
        Write-Warning 'Reapplying Full Access can briefly interrupt mailbox access.'
    }
    $answer = Read-Host 'Apply these changes? Enter Y or y'
    if ($answer -ne 'Y') { Write-Host 'Cancelled. No changes made.'; return }

    $removed = $false
    try {
        if ($existing.Count -gt 0) {
            Remove-MailboxPermission -Identity $mailboxId -User $delegate -AccessRights FullAccess -InheritanceType All -Confirm:$false -ErrorAction Stop
            $removed = $true
        }
        Add-MailboxPermission -Identity $mailboxId -User $delegate -AccessRights FullAccess -InheritanceType All -AutoMapping:${autoLiteral} -Confirm:$false -ErrorAction Stop | Out-Null
    } catch {
        Write-Error "Permission change failed: $($_.Exception.Message)"
        if ($removed) { Write-Warning 'The direct FullAccess grant may now be absent. Restore it manually before leaving this task.' }
        return
    }

    # Preserve an existing Send As grant; add one only when it is absent.
    try {
        if ($sendAs.Count -eq 0) {
            Add-RecipientPermission -Identity $mailboxId -Trustee $delegate -AccessRights SendAs -Confirm:$false -ErrorAction Stop | Out-Null
        }
    } catch {
        Write-Error "FullAccess was configured, but granting Send As failed: $($_.Exception.Message)"
        Write-Warning 'The change is incomplete. Review Send As permissions before reporting success.'
        return
    }

    try {
        $verified = @(Get-MailboxPermission -Identity $mailboxId -User $delegate -ErrorAction Stop | Where-Object {
            -not $_.IsInherited -and -not $_.Deny -and $_.AccessRights -contains 'FullAccess'
        })
        $verifiedSendAs = @(Get-RecipientPermission -Identity $mailboxId -Trustee $delegate -ErrorAction Stop | Where-Object {
            $_.AccessRights -contains 'SendAs' -and $_.AccessControlType -eq 'Allow'
        })
    } catch {
        Write-Warning "The changes were submitted, but the Exchange permission check failed: $($_.Exception.Message)"
        return
    }

    $missing = @()
    if ($verified.Count -eq 0) { $missing += 'Full Access' }
    if ($verifiedSendAs.Count -eq 0) { $missing += 'Send As' }
    if ($missing.Count -gt 0) {
        Write-Warning "Exchange did not return an allowed grant for: $($missing -join ', '). Check permissions in Exchange Online."
        return
    }

    $fullAccessResult = if ($removed) { 'reapplied' } else { 'added' }
    $sendAsResult = if ($sendAs.Count -gt 0) { 'existing grant kept' } else { 'added' }
    Write-Host ''
    Write-Host 'SUCCESS - Mailbox permissions verified in Exchange Online' -ForegroundColor Green
    Write-Host "  Mailbox:       $mailboxId" -ForegroundColor Green
    Write-Host "  Delegate:      $($principal.PrimarySmtpAddress)" -ForegroundColor Green
    Write-Host "  Full Access:   Verified ($fullAccessResult)" -ForegroundColor Green
    Write-Host "  Send As:       Verified ($sendAsResult)" -ForegroundColor Green
    Write-Host "  Automapping:   Requested $autoMappingLabel"
}`;
      }
      function update() {
        const mailbox = mailboxInput.value.trim();
        const mailboxValid = validEmail(mailbox);
        const webLink = mailboxValid ? 'https://outlook.office.com/mail/' + encodeURIComponent(mailbox).replace(/'/g, '%27').replace(/%40/g, '@') + '/' : '';
        $('mailbox-web-link').value = webLink;
        const openLink = $('open-mailbox-link');
        openLink.hidden = !webLink;
        if (webLink) openLink.href = webLink;
        else openLink.removeAttribute('href');
        $('copy-mailbox-link').disabled = !webLink;
        const delegate = delegateInput.value.trim();
        const auto = document.querySelector('input[name="automapping"]:checked').value === 'true';
        const delegateValid = validEmail(delegate);
        const sameAddress = mailboxValid && delegateValid && mailbox.toLowerCase() === delegate.toLowerCase();
        showError(mailboxInput, 'mailbox-hint', mailbox && !mailboxValid ? 'Enter a valid mailbox email.' : '');
        let delegateError = delegate && !delegateValid ? 'Enter a valid delegate email.' : '';
        if (sameAddress) delegateError = 'Use a different email from the shared mailbox.';
        showError(delegateInput, 'delegate-hint', delegateError);
        const ready = mailboxValid && delegateValid && !sameAddress;
        changeCode = ready ? buildChange(mailbox, delegate, auto) : '';
        $('change-code').textContent = changeCode || 'Enter valid mailbox and delegate emails to see the script.';
        $('change-code').classList.toggle('empty', !ready);
        $('copy-change').disabled = !ready;
        $('copy-all').disabled = !ready;
      }
      function announce(message, success = true) {
        const status = $('copy-status');
        toolbox.copyFeedback(status, message, success);
        status.classList.add('show');
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => status.classList.remove('show'), 3300);
      }
      async function copy(text, label, preview) {
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
          else {
            const box = document.createElement('textarea');
            box.value = text;
            box.style.position = 'fixed';
            box.style.opacity = '0';
            document.body.appendChild(box);
            try {
              box.select();
              if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
            } finally { box.remove(); }
          }
          announce(label + ' copied to clipboard.');
        } catch {
          if (preview) preview.open = true;
          announce('Copy was blocked. Select the text and copy it manually.', false);
        }
      }
      mailboxInput.addEventListener('input', update);
      $('copy-mailbox-link').addEventListener('click', () => {
        const link = $('mailbox-web-link').value;
        if (link) return copy(link, 'Mailbox link');
      });
      $('mailbox-web-link').addEventListener('click', event => event.target.select());
      delegateInput.addEventListener('input', update);
      document.querySelectorAll('input[name="automapping"]').forEach(input => input.addEventListener('change', update));
      $('copy-connect').addEventListener('click', () => copy(connectCode, 'Connection script'));
      $('copy-change').addEventListener('click', () => changeCode && copy(changeCode, 'Change script'));
      $('copy-all').addEventListener('click', () => changeCode && copy(connectCode + '\n\n' + changeCode, 'Script', $('script-preview')));
      update();
}
