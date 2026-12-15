// Unwired Brain YouTube Download.app's executable (Contents/MacOS/launcher). A compiled binary rather than a script so
// the app can be signed with the hardened runtime and notarized by Apple. It just runs Resources/launcher.sh.
#include <libgen.h>
#include <limits.h>
#include <mach-o/dyld.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(void) {
  char exe[PATH_MAX], real[PATH_MAX], script[PATH_MAX];
  uint32_t size = sizeof exe;
  if (_NSGetExecutablePath(exe, &size) != 0 || !realpath(exe, real)) return 1;
  snprintf(script, sizeof script, "%s/../Resources/launcher.sh", dirname(real));
  execl("/bin/bash", "bash", script, (char *)NULL);
  perror("launcher");
  return 1;
}
