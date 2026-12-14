// Laboratorio sin socket. La prueba de control usa el mismo almacén sin importar Baileys.
import {initAuthCreds,proto} from '@whiskeysockets/baileys'
import {openTypedLab} from './typed-lab.js'
export {verifyColdLab} from './typed-lab.js'

export function openBaileysLab(create=false,expected) {
  return openTypedLab({initAuthCreds,syncKey:proto.Message.AppStateSyncKeyData},create,expected)
}
