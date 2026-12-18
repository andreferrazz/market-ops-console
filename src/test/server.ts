import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import data from "@/data/data.json";

/** The network as tests see it: the real dataset behind the real endpoint. */
export const server = setupServer(
  http.get("*/api/dataset", () => HttpResponse.json(data)),
);
