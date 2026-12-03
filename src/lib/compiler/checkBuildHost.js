import os from "os";

// The macOS toolchain is built for Apple Silicon only. The application itself
// is an x64 one, run through Rosetta there, so process.arch can't tell the two
// kinds of Mac apart: the processor's name does.
const checkBuildHost = (platform = process.platform, cpus = os.cpus()) => {
  const model = (cpus[0] && cpus[0].model) || "";
  if (platform === "darwin" && /intel/i.test(model)) {
    throw new Error(
      "Building a ROM needs a Mac with Apple Silicon: Intel Macs aren't supported."
    );
  }
};

export default checkBuildHost;
