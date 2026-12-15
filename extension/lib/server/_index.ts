import registerJobs from "./jobs";
import { warmUpModel } from "../ai/model";
import registerPorts from "./ports";
import registerCommands from "./commands";

export default function server() {
  warmUpModel();
  registerPorts();
  registerJobs();
  registerCommands();
}
