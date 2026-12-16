export function client(send) {
  return async (operation, data={}) => send(operation,data)
}
