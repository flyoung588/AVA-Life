// Environment utilities for API configuration
export const getEnvVar = (key, defaultValue = '') => {
  return process.env[key] || defaultValue;
};

export const getEnvVarAsNumber = (key, defaultValue = 0) => {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
};

export const getEnvVarAsBoolean = (key, defaultValue = false) => {
  const value = process.env[key];
  return value ? value.toLowerCase() === 'true' : defaultValue;
};