import { warningDeleteModalHandler, warningClearConfirmModalHandler } from '../../../handlers/warningHandlers.js';

const deleteExecute = typeof warningDeleteModalHandler === 'function'
  ? warningDeleteModalHandler
  : warningDeleteModalHandler.execute;

const clearExecute = typeof warningClearConfirmModalHandler === 'function'
  ? warningClearConfirmModalHandler
  : warningClearConfirmModalHandler.execute;

export default [
  {
    name: 'advertencia_eliminar_modal',
    execute: deleteExecute
  },
  {
    name: 'advertencia_claro_confirmar_modal',
    execute: clearExecute
  }
];
