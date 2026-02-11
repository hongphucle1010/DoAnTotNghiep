#pragma once

#include <memory>
#include <string>

class IBloomService;
class BloomController;

/**
 * IPC server: owns HTTP server lifecycle and delegates route handling to controller.
 * SRP: Responsible only for server lifecycle (start, run, stop).
 * DIP: Depends on IBloomService abstraction.
 */
class BloomIPCServer {
public:
    BloomIPCServer();
    BloomIPCServer(std::string host, int port);
    ~BloomIPCServer();

    void start();
    void run();
    void stop();

private:
    std::string host_;
    int port_;
    bool running_{false};
    std::unique_ptr<IBloomService> service_;
    std::unique_ptr<BloomController> controller_;
};
