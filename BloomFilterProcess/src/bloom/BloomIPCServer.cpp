#include "bloom/BloomIPCServer.hpp"
#include "bloom/controller/BloomController.hpp"
#include "bloom/service/BloomServiceImpl.hpp"
#include "bloom/service/IBloomService.hpp"

#include "httplib.h"

#include <chrono>
#include <iostream>
#include <memory>
#include <thread>

BloomIPCServer::BloomIPCServer()
    : BloomIPCServer("0.0.0.0", 8080) {}

BloomIPCServer::BloomIPCServer(std::string host, int port)
    : host_(std::move(host)),
      port_(port),
      service_(std::make_unique<BloomServiceImpl>()),
      controller_(std::make_unique<BloomController>(*service_)) {}

BloomIPCServer::~BloomIPCServer() = default;

void BloomIPCServer::start() {
    running_ = true;
    std::cout << "[BloomIPCServer] started\n";
}

void BloomIPCServer::run() {
    std::cout << "[BloomIPCServer] starting HTTP interface on http://"
              << host_ << ":" << port_ << "\n";

    httplib::Server svr;
    controller_->registerRoutes(svr);

    std::string host = host_;
    int port = port_;
    std::thread server_thread([&svr, host, port]() {
        if (!svr.listen(host.c_str(), port)) {
            std::cerr << "[BloomIPCServer] Failed to start HTTP server on "
                      << host << ":" << port << "\n";
        }
    });

    std::cout << "[BloomIPCServer] HTTP server thread started\n";

    while (running_) {
        std::this_thread::sleep_for(std::chrono::seconds(1));
    }

    svr.stop();
    if (server_thread.joinable()) {
        server_thread.join();
    }

    std::cout << "[BloomIPCServer] HTTP server stopped\n";
}

void BloomIPCServer::stop() {
    running_ = false;
    std::cout << "[BloomIPCServer] stopped\n";
}
