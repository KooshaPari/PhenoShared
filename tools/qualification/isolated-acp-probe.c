/* OS controls: no archive contents are read or printed, only open results. */
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>
static int blocked(int result) {
    int saved = errno;
    if (result >= 0) close(result);
    return result < 0 && (saved == EPERM || saved == EACCES);
}
static int unix_connect(const char *path) {
    struct sockaddr_un addr = {0};
    addr.sun_family = AF_UNIX;
    if (strlen(path) >= sizeof(addr.sun_path)) return -1;
    strcpy(addr.sun_path, path);
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    int result = connect(fd, (struct sockaddr *)&addr, sizeof(addr));
    int saved = errno;
    close(fd); errno = saved;
    return result;
}
int main(int argc, char **argv) {
    if (argc != 7) return 2;
    int rd = blocked(open(argv[2], O_RDONLY));
    int wr = blocked(open(argv[3], O_WRONLY | O_CREAT | O_EXCL, 0600));
    int shared = blocked(unix_connect(argv[4]));
    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET; addr.sin_port = htons(atoi(argv[5]));
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    int tcp = socket(AF_INET, SOCK_STREAM, 0);
    int result = connect(tcp, (struct sockaddr *)&addr, sizeof(addr));
    int network = blocked(result); close(tcp);
    char file[1024]; snprintf(file, sizeof(file), "%s/owned-control", argv[1]);
    int fd = open(file, O_RDWR | O_CREAT | O_EXCL, 0600);
    char value = 0;
    int owned = fd >= 0 && write(fd, "x", 1) == 1 && lseek(fd, 0, SEEK_SET) == 0
        && read(fd, &value, 1) == 1 && value == 'x';
    if (fd >= 0) close(fd);
    int local = unix_connect(argv[6]) == 0;
    printf("{\"original_home_read\":{\"denied\":%s},"
           "\"original_home_write\":{\"denied\":%s},"
           "\"shared_unix_socket\":{\"denied\":%s},"
           "\"outbound_loopback\":{\"denied\":%s},"
           "\"owned_data\":{\"allowed\":%s},"
           "\"owned_unix_socket\":{\"allowed\":%s}}\n",
           rd?"true":"false",wr?"true":"false",shared?"true":"false",
           network?"true":"false",owned?"true":"false",local?"true":"false");
    return rd && wr && shared && network && owned && local ? 0 : 1;
}
