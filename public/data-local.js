import {client} from './data-client.js'
import {request as authenticated} from './access.js'
export const request=client(authenticated)
