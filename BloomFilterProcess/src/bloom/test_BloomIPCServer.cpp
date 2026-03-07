#include<gtest/gtest.h>
#include "bloom/BloomIPCServer.hpp"

TEST(BloomIPCServer, TestDefaultConstructor)
{
    BloomIPCServer server;
    EXPECT_EQ(server.host(), "0.0.0.0");
    EXPECT_EQ(server.port(), 8080);
}

TEST(BloomIPCServer, TestConstructorWithHostAndPort)
{
    BloomIPCServer server("127.0.0.1", 8080);
    EXPECT_EQ(server.host(), "127.0.0.1");
    EXPECT_EQ(server.port(), 8080);
}