import {installDrillAudio} from './drill-audio.js';
// These are reading pages with question dialogs, not automatically graded work.
// Keep their music silent and expose the shared settings in the existing footer.
window.workbookReadingSound=installDrillAudio({workbookId:'learn-with-ai'});
