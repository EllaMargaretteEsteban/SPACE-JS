export default class HttpError extends Error {
  constructor(status, message, code = 'SERVER_ERROR', fields = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
