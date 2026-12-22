import './styles/estimator.css';
import { start } from './estimator.ts';

/** A problem in the estimator must never stop the rest of the page from working. */
function safely(): void {
  try {
    start();
  } catch (error) {
    console.error('Kiln estimator:', error);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safely);
else safely();
