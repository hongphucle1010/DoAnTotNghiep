#include "bloom/BloomIPCServer.hpp"
#include <csignal>
#include <iostream>

static BloomIPCServer* g_server = nullptr;

void handleSignal(int) {
    if (g_server) {
        g_server->stop();
    }
}

int main() {
    BloomIPCServer server;
    g_server = &server;

    std::signal(SIGINT, handleSignal);
    std::signal(SIGTERM, handleSignal);

    server.start();
    server.run();

    std::cout << "[Main] exited cleanly\n";
    return 0;
}
