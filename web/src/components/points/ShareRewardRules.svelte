<script lang="ts">
    import { t } from "$lib/i18n/translations";
</script>

<div class="rules">
    <p><strong aria-hidden="true">&#10003;</strong><span>{$t("dialog.offer.share_allowed")}</span></p>
    <p class="blocked"><strong aria-hidden="true">&#10007;</strong><span>{$t("dialog.offer.share_blocked")}</span></p>
    <b>{$t("dialog.offer.share_proof")}</b>
</div>

<style>
    .rules { display: grid; gap: 6px; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
    p { display: flex; gap: 8px; margin: 0; padding: 9px; border-radius: 8px; background: rgba(22, 163, 74, .11); }
    strong { color: #16a34a; font-size: 19px; line-height: 1; }
    .blocked { background: rgba(239, 68, 68, .11); }
    .blocked strong { color: #ef4444; }
</style>
