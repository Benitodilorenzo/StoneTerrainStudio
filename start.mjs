// The generated file is both the main editor and the shell for one local detail view.
// Only bundled code goes into srcdoc. A recipe is data and never becomes HTML.
const mode=window.felsDraft?.mode??location.hash.slice(1)
if(['wall','cliff','ground','draw'].includes(mode))import('./atelier.mjs')
else if(['rock','test'].includes(mode)||new URLSearchParams(location.search).has('gestein'))import('./viewer.mjs')
else import('./hof.mjs')
