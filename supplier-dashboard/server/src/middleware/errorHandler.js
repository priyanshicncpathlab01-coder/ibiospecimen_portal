import mongoose from 'mongoose';
import { HttpError } from '../utils/httpError.js';

export function notFound(req, res) {
  res.status(404).json({ message: 'This address does not exist on the server.' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, ...(err.details && { details: err.details }) });
  }

  // body-parser errors
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'The data you sent is too large. Try uploading fewer rows at once.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The data sent to the server was not readable.' });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ message: 'Some values are not valid.', details });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: 'That ID is not valid.' });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'This record already exists. Please refresh and try again.' });
  }
  if (err.message?.startsWith('Not allowed by CORS')) {
    return res.status(403).json({ message: 'This website is not allowed to use the API.' });
  }

  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again in a moment.' });
}
