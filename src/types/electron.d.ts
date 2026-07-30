import { WorkLoggerAPI } from '../preload';

declare global {
  interface Window {
    api: WorkLoggerAPI;
  }
}

export {};
