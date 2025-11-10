import axios from "axios";
export async function apiFetch(url, options) {
  const response = await axios.get(url, options);
  return response.data;
}