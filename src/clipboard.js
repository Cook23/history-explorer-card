// The clipboard: a text put in it, wherever the page may write there.

// text copied to the clipboard → whether it is: by the clipboard, else — refused, outside a
// secure context — through a selection of a text box put in host for that time
export function copyToClipboard(text, host)
{
    const byHand = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        ( host ?? document.body ).appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = !!document.execCommand?.('copy'); } catch( e ) { ok = false; }
        ta.remove();
        return ok;
    };
    return navigator.clipboard?.writeText ? navigator.clipboard.writeText(text).then(() => true, byHand) : Promise.resolve(byHand());
}
