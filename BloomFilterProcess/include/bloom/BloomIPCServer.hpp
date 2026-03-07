#pragma once

#include <memory>
#include <string>

class BloomService;
class BloomController;

/**
 * IPC server: owns HTTP server lifecycle and delegates route handling to controller.
 * SRP: Responsible only for server lifecycle (start, run, stop).
 */
class BloomIPCServer
{
public:
    BloomIPCServer();
    BloomIPCServer(std::string host, int port);
    ~BloomIPCServer();

    void start();
    void run();
    void stop();

    const std::string& host() const { return host_; }
    int port() const { return port_; }

private:
    std::string host_;
    int port_;
    bool running_{false};
    std::unique_ptr<BloomService> service_;
    std::unique_ptr<BloomController> controller_;
};
