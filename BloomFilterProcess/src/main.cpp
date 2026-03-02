#include "bloom/BloomIPCServer.hpp"
#include <csignal>
#include <iostream>

namespace
{

    BloomIPCServer *g_server = nullptr;

    void onSignal(int)
    {
        if (g_server)
            g_server->stop();
    }

    void setupSignalHandling(BloomIPCServer &server)
    {
        g_server = &server;
        std::signal(SIGINT, onSignal);
        std::signal(SIGTERM, onSignal);
    }

    void clearSignalHandling()
    {
        g_server = nullptr;
    }

} // namespace

int main()
{
    BloomIPCServer server;
    setupSignalHandling(server);
    server.start();
    server.run();
    clearSignalHandling();

    std::cout << "[Main] exited cleanly\n";
    return 0;
}
